import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CUSTOM_NET_KEY } from "@/lib/design";
import { copyTemplate } from "@/lib/copyTemplate";
import { cubeCustomNet, customToTemplate, emptyCustomNet, getTemplate, type CustomNet } from "@/lib/templates";
import { loadCustomNet } from "@/lib/finish";
import { boxOf } from "@/lib/boxes";
import { facing, setClosure } from "@/lib/closures";
import { edgeLength } from "@/lib/lengths";
import { sleeve } from "@/lib/testNets";
import { NetEditor } from "./NetEditor";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ usePathname: () => "/templates/new", useRouter: () => ({ push }) }));

// jsdom has no ResizeObserver; the stage is measured with one.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
} as unknown as typeof ResizeObserver;

// Nor does it place an SVG on the screen: a px there is a unit of the drawing.
(SVGElement.prototype as SVGGraphicsElement).getScreenCTM ??= () => null;

const start = (net: CustomNet) => localStorage.setItem(CUSTOM_NET_KEY, JSON.stringify(net));

/** A click on corner `point` of the picked page, on the stage. */
function pickCorner(point: string) {
  const stage = screen.getByLabelText(/, folded$/);
  const grip = stage.querySelector(`[data-corner="${point}"] circle`)!;
  fireEvent.pointerDown(grip, { pointerId: 1, pointerType: "mouse", button: 0, clientX: 10, clientY: 10 });
  fireEvent.pointerUp(grip, { pointerId: 1, pointerType: "mouse", button: 0, clientX: 10, clientY: 10 });
}

/** A click on edge `edge` ("page:edge") on the stage. */
function pickEdge(edge: string) {
  const grip = screen.getByLabelText(/, folded$/).querySelector(`[data-edge="${edge}"]`)!;
  fireEvent.pointerDown(grip, { pointerId: 1, pointerType: "mouse", button: 0, clientX: 10, clientY: 10 });
  fireEvent.pointerUp(grip, { pointerId: 1, pointerType: "mouse", button: 0, clientX: 10, clientY: 10 });
}

describe("building a template: on to finishing it", () => {
  beforeEach(() => localStorage.clear());

  it("takes the cube it starts with along, nothing changed on it", () => {
    render(<NetEditor />);
    const pages = Object.keys(cubeCustomNet().pages);
    fireEvent.click(screen.getByRole("button", { name: "Finish template" }));
    expect(push).toHaveBeenCalledWith("/templates/new/finish");
    expect(Object.keys(loadCustomNet()?.pages ?? {})).toEqual(pages);
  });
});

describe("building a template: an edge's length", () => {
  beforeEach(() => localStorage.clear());

  const kept = (): CustomNet => JSON.parse(localStorage.getItem(CUSTOM_NET_KEY)!);

  it("shows the picked edge's length in cm, and only that one", () => {
    const one = emptyCustomNet();
    start(one);
    render(<NetEditor />);
    expect(screen.queryByRole("textbox", { name: "Length in cm" })).toBeNull();
    pickEdge(`${one.root}:0`);
    expect(screen.getByRole("textbox", { name: "Length in cm" })).toHaveValue("5");
  });

  /** Clicks into the picked edge's length and types `text` over it. */
  const type = (text: string) => {
    const field = screen.getByRole("textbox", { name: "Length in cm" });
    act(() => field.focus());
    fireEvent.change(field, { target: { value: text } });
    return field;
  };

  it("takes a length typed over it with Enter: the net changes, and undoes as one", () => {
    const one = emptyCustomNet();
    start(one);
    render(<NetEditor />);
    pickEdge(`${one.root}:0`);
    const line = () => Number(document.querySelector("[data-picked-edge]")!.getAttribute("stroke-width"));
    const thin = line();
    const field = type("7,5");
    // Drawn thicker while it is typed, the net as it was until Enter.
    expect(line()).toBeGreaterThan(thin);
    expect(screen.getByRole("textbox", { name: "Length in cm" })).toHaveValue("7,5");
    fireEvent.keyDown(field, { key: "Enter" });
    expect(edgeLength(kept(), one.root, 0)).toBeCloseTo(75);
    // The side across from it as it was.
    expect(edgeLength(kept(), one.root, 2)).toBe(50);
    // Still picked, showing its new length.
    expect(screen.getByRole("textbox", { name: "Length in cm" })).toHaveValue("7,5");
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(edgeLength(kept(), one.root, 0)).toBe(50);
  });

  it("moves the end of the edge picked last, whichever other corner was picked since", () => {
    const one = emptyCustomNet();
    const [a, b, c] = one.pages[one.root].corners;
    for (const [picks, moves] of [
      [[b, a], a],
      [[a, b], b],
      [[b, a, c], a],
    ] as const) {
      start(one);
      const { unmount } = render(<NetEditor />);
      picks.forEach(pickCorner);
      pickEdge(`${one.root}:0`);
      fireEvent.keyDown(type("8"), { key: "Enter" });
      expect(edgeLength(kept(), one.root, 0)).toBeCloseTo(80);
      const moved = Object.keys(one.points).filter((k) => kept().points[k].some((v, i) => Math.abs(v - one.points[k][i]) > 0.01));
      expect(moved).toEqual([moves]);
      unmount();
    }
  });

  it("lets what was typed go with Escape", () => {
    const one = emptyCustomNet();
    start(one);
    render(<NetEditor />);
    pickEdge(`${one.root}:0`);
    fireEvent.keyDown(type("9"), { key: "Escape" });
    expect(screen.getByRole("textbox", { name: "Length in cm" })).toHaveValue("5");
    expect(localStorage.getItem(CUSTOM_NET_KEY)).toBe(JSON.stringify(one));
  });

  it("says why a length can't be", () => {
    const one = emptyCustomNet();
    start(one);
    render(<NetEditor />);
    pickEdge(`${one.root}:0`);
    fireEvent.keyDown(type("0"), { key: "Enter" });
    expect(screen.getByText("That is too short")).toBeInTheDocument();
  });
});

describe("building a template: dragging a corner", () => {
  beforeEach(() => localStorage.clear());

  const kept = (): CustomNet => JSON.parse(localStorage.getItem(CUSTOM_NET_KEY)!);
  /** Where corner `point` is on the drawing. */
  const at = (point: string) => {
    const c = document.querySelector(`[data-corner="${point}"] circle`)!;
    return [Number(c.getAttribute("cx")), Number(c.getAttribute("cy"))];
  };
  /** Presses corner `point` and drags it to each of `stops` in turn, holding it there. */
  const drag = (point: string, ...stops: number[][]) => {
    const [x, y] = at(point);
    const to = ([clientX, clientY]: number[]) => ({ pointerId: 1, pointerType: "mouse", button: 0, clientX, clientY });
    const stage = screen.getByLabelText(/, folded$/);
    stage.setPointerCapture = () => {};
    fireEvent.pointerDown(document.querySelector(`[data-corner="${point}"] circle`)!, to([x, y]));
    for (const s of stops) fireEvent.pointerMove(stage, to(s));
  };

  it("settles its edge on a whole or half cm, straight on, and shows how long it is", () => {
    const one = emptyCustomNet();
    start(one);
    render(<NetEditor />);
    const [a, b] = one.pages[one.root].corners;
    const [p, q] = [at(a), at(b)];
    drag(b, [q[0] + (q[0] - p[0]) * 0.27, q[1] + (q[1] - p[1]) * 0.27]);
    const long = edgeLength(kept(), one.root, 0);
    expect(long).toBeGreaterThan(54);
    expect(long).toBeLessThan(71);
    expect((long / 5) % 1).toBeCloseTo(0, 2);
    expect(kept().points[b][1]).toBeCloseTo(one.points[b][1]);
    expect(screen.getByText(`${String(Math.round(long) / 10).replace(".", ",")} cm`)).toBeInTheDocument();
  });

  it("settles both its edges on whole or half cm, pulled out aslant between two", () => {
    // On a stage 800 px wide, where the grid is finer than half a cm.
    const box = vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 800, bottom: 800, width: 800, height: 800 } as DOMRect);
    const one = emptyCustomNet();
    start(one);
    render(<NetEditor />);
    const [a, b, c] = one.pages[one.root].corners.map(at);
    // About 7 mm on along one edge and 2 mm along the other.
    drag(one.pages[one.root].corners[1], [0, 1].map((k) => b[k] + (b[k] - a[k]) * 0.14 + (b[k] - c[k]) * 0.045));
    for (const edge of [0, 1]) {
      const long = edgeLength(kept(), one.root, edge) / 5;
      expect(Math.abs(long - Math.round(long))).toBeLessThan(0.01);
    }
    box.mockRestore();
  });

  it("lights the edges that are as long as its own", () => {
    const one = emptyCustomNet();
    start(one);
    render(<NetEditor />);
    const b = one.pages[one.root].corners[1];
    const [x, y] = at(b);
    expect(document.querySelectorAll("[data-same-length]")).toHaveLength(0);
    // Away and back: the square's four sides are alike again.
    drag(b, [x + 30, y], [x, y]);
    expect(edgeLength(kept(), one.root, 0)).toBeCloseTo(50);
    expect(document.querySelectorAll("[data-same-length]")).toHaveLength(4);
  });
});

describe("building a template: rounding a corner", () => {
  beforeEach(() => localStorage.clear());

  it("offers Round corner beside Delete corner for a corner no other page meets", () => {
    const one = emptyCustomNet();
    start(one);
    render(<NetEditor />);
    pickCorner(one.pages[one.root].corners[0]);
    expect(screen.getByRole("button", { name: "Delete corner" })).toBeInTheDocument();
    const round = screen.getByRole("button", { name: "Round corner" });
    // Its slider and field come with a click on it and go with the next; the corner stays as it was.
    const slider = () => screen.queryByRole("slider", { name: "Corner radius" });
    expect(slider()).toBeNull();
    fireEvent.click(round);
    expect(slider()).toHaveValue("0");
    fireEvent.click(round);
    expect(slider()).toBeNull();
    fireEvent.click(round);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(slider()).toBeNull();
    expect(round).toBeInTheDocument();
  });

  it("offers nothing to round where pages meet", () => {
    const cube = cubeCustomNet();
    start(cube);
    render(<NetEditor />);
    pickCorner(cube.pages[cube.root].corners[0]);
    expect(screen.getByRole("button", { name: "Delete corner" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Round corner" })).toBeNull();
  });

  describe("by a percentage", () => {
    const slider = () => screen.getByRole("slider", { name: "Corner radius" });
    const field = () => screen.getByRole("spinbutton", { name: "Corner radius in %" });
    const saved = () => (JSON.parse(localStorage.getItem(CUSTOM_NET_KEY)!) as CustomNet).rounds ?? {};
    /** Picks corner `point` and opens its radius. */
    const open = (point: string) => {
      pickCorner(point);
      fireEvent.click(screen.getByRole("button", { name: "Round corner" }));
    };
    /** One page, 80 × 80 mm. */
    const page80 = () => {
      const one = emptyCustomNet();
      const corners = one.pages[one.root].corners;
      const at = [[0, 0], [80, 0], [80, 80], [0, 80]] as const;
      start({ ...one, points: Object.fromEntries(corners.map((c, i) => [c, [...at[i]]])) as CustomNet["points"] });
      render(<NetEditor />);
      return corners;
    };

    it("sets how round the picked corner is, from sharp at 0 to all the way at 100", () => {
      const [a] = page80();
      open(a);
      expect(slider()).toHaveValue("0");
      expect(slider()).toHaveAttribute("max", "100");
      fireEvent.change(slider(), { target: { value: "50" } });
      expect(saved()).toEqual({ [a]: expect.closeTo(40) });
      expect(field()).toHaveValue(50);
      fireEvent.change(field(), { target: { value: "100" } });
      expect(saved()).toEqual({ [a]: expect.closeTo(80) });
      fireEvent.change(field(), { target: { value: "0" } });
      expect(saved()).toEqual({});
    });

    it("keeps a percentage of its own for each corner", () => {
      const [a, b] = page80();
      open(a);
      fireEvent.change(slider(), { target: { value: "25" } });
      open(b);
      expect(field()).toHaveValue(0);
      fireEvent.change(slider(), { target: { value: "75" } });
      expect(saved()).toEqual({ [a]: expect.closeTo(20), [b]: expect.closeTo(60) });
      open(a);
      expect(field()).toHaveValue(25);
    });

    it("leaves sharp with the first step also on a small page", () => {
      const one = emptyCustomNet();
      const corners = one.pages[one.root].corners;
      const at = [[0, 0], [20, 0], [20, 20], [0, 20]] as const;
      start({ ...one, points: Object.fromEntries(corners.map((c, i) => [c, [...at[i]]])) as CustomNet["points"] });
      render(<NetEditor />);
      open(corners[0]);
      fireEvent.change(slider(), { target: { value: "1" } });
      expect(saved()).toEqual({ [corners[0]]: 0.5 });
    });

    it("undoes a slide as one, the slider still in hand", () => {
      const [a] = page80();
      open(a);
      slider().focus();
      for (const value of ["10", "30", "60"]) fireEvent.change(slider(), { target: { value } });
      fireEvent.keyDown(slider(), { key: "z", ctrlKey: true });
      expect(saved()).toEqual({});
      expect(slider()).toHaveValue("0");
    });

    it("offers no percentage where pages meet", () => {
      const cube = cubeCustomNet();
      start(cube);
      render(<NetEditor />);
      pickCorner(cube.pages[cube.root].corners[0]);
      expect(screen.queryByRole("slider", { name: "Corner radius" })).toBeNull();
    });
  });
});

describe("building a template: closing a box's ends", () => {
  beforeEach(() => localStorage.clear());

  const kept = (): CustomNet => JSON.parse(localStorage.getItem(CUSTOM_NET_KEY)!);
  const stage = () => screen.getByLabelText(/, folded$/);
  const click = (el: Element) => {
    const at = { pointerId: 1, pointerType: "mouse", button: 0, clientX: 10, clientY: 10 };
    fireEvent.pointerDown(el, at);
    fireEvent.pointerUp(el, at);
  };
  const marks = () => stage().querySelectorAll("[data-end-mark]");
  const flaps = () => stage().querySelectorAll('[data-flap]');
  const yellow = () => screen.queryByRole("toolbar", { name: "Closure" });
  const white = () => screen.queryByRole("toolbar", { name: /^(Page|Pages|Edge|Corner|Snap-lock)$/ });
  const page = (n: number) => screen.getAllByRole("button", { name: `Page ${n}` })[0];
  const choose = (name: string) => {
    fireEvent.click(within(yellow()!).getByRole("button", { name: /^Closure: / }));
    fireEvent.click(within(yellow()!).getByRole("button", { name }));
  };
  /** The sleeve with its first wall picked, then the end along the walls' bottom edges. */
  const openEnd = () => {
    start(sleeve());
    render(<NetEditor />);
    click(stage().querySelector('[data-end="w0:2"]')!);
  };

  it("marks both ends of four walls while anything of the shape is picked, and only then", () => {
    start(cubeCustomNet());
    render(<NetEditor />);
    click(page(2));
    expect(marks()).toHaveLength(2);
    // A wall picked: only the marking, no buttons.
    expect(yellow()).toBeNull();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(marks()).toHaveLength(0);
  });

  it("marks nothing on a shape without four walls", () => {
    start(sleeve([80, 50, 80]));
    render(<NetEditor />);
    expect(marks()).toHaveLength(0);
  });

  it("brings up the yellow bar alone for an open end", () => {
    openEnd();
    expect(yellow()).toBeInTheDocument();
    expect(white()).toBeNull();
  });

  it("brings up the yellow bar beside the page's own for an end a page closes", () => {
    start(cubeCustomNet());
    render(<NetEditor />);
    click(page(1));
    expect(yellow()).toBeInTheDocument();
    expect(within(white()!).getByRole("button", { name: "Lay flat" })).toBeInTheDocument();
    expect(within(white()!).getByRole("button", { name: "Delete page" })).toBeInTheDocument();
  });

  it("puts a snap-lock's four flaps on, picked: its bin takes it off, and Ctrl + Z brings it back", () => {
    openEnd();
    choose("Snap-lock");
    expect(flaps().length).toBeGreaterThanOrEqual(4);
    expect(kept().closures).toEqual([{ kind: "snap", page: "w0", edge: 2 }]);
    fireEvent.click(within(white()!).getByRole("button", { name: "Delete snap-lock" }));
    expect(flaps()).toHaveLength(0);
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(flaps().length).toBeGreaterThanOrEqual(4);
    // Let go, then picked again with a click on it: the Delete key takes it off as well.
    fireEvent.keyDown(window, { key: "Escape" });
    click(flaps()[0]);
    expect(yellow()).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Delete" });
    expect(flaps()).toHaveLength(0);
  });

  it("makes the page that closed the end give way to a snap-lock", () => {
    start(cubeCustomNet());
    render(<NetEditor />);
    // The page it stands on, picked from the start.
    choose("Snap-lock");
    expect(Object.keys(kept().pages)).toHaveLength(5);
    expect(flaps().length).toBeGreaterThanOrEqual(4);
  });

  it("takes the snap-lock off by itself once a wall no longer fits", () => {
    openEnd();
    choose("Snap-lock");
    click(page(1));
    const grip = [...stage().querySelectorAll('[data-corner="b0"] circle')].at(-1)!;
    const [x, y] = [Number(grip.getAttribute("cx")), Number(grip.getAttribute("cy"))];
    stage().setPointerCapture = () => {};
    const at = (dx: number, dy: number) => ({ pointerId: 1, pointerType: "mouse", button: 0, clientX: x + dx, clientY: y + dy });
    fireEvent.pointerDown(grip, at(0, 0));
    fireEvent.pointerMove(stage(), at(30, 40));
    fireEvent.pointerUp(stage(), at(30, 40));
    expect(kept().points.b0).not.toEqual([0, 60]);
    expect(flaps()).toHaveLength(0);
    // Gone for good with the next change, not lying in wait.
    fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Other" } });
    expect(kept().closures).toEqual([]);
  });

  it("closes the end with a tuck flap's page, and turns it on to the next wall", () => {
    openEnd();
    choose("Tuck flap");
    expect(Object.keys(kept().pages)).toHaveLength(5);
    expect(within(white()!).getByRole("button", { name: "Delete page" })).toBeInTheDocument();
    expect(kept().closures![0].page).toBe("w0");
    fireEvent.click(within(yellow()!).getByRole("button", { name: "Turn closure" }));
    expect(Object.keys(kept().pages)).toHaveLength(5);
    expect(kept().closures![0].page).toBe("w1");
  });
});

describe("building a template: an end standing open", () => {
  beforeEach(() => localStorage.clear());

  const kept = (): CustomNet => JSON.parse(localStorage.getItem(CUSTOM_NET_KEY)!);
  const stage = () => screen.getByLabelText(/, folded$/);
  const at = (clientX: number, clientY: number) => ({ pointerId: 1, pointerType: "mouse", button: 0, clientX, clientY });
  const click = (el: Element) => (fireEvent.pointerDown(el, at(10, 10)), fireEvent.pointerUp(el, at(10, 10)));
  const outline = (page: string) => stage().querySelector(`[data-page="${page}"] path`)!.getAttribute("d")!;
  const middle = (page: string) => {
    const ps = [...outline(page).matchAll(/(-?[\d.e-]+),(-?[\d.e-]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
    return [0, 1].map((k) => ps.reduce((s, p) => s + p[k], 0) / ps.length);
  };
  /** A cube whose top, c2_1, is a tuck flap hung from its front, c2_2; its page picked. */
  const begin = () => {
    start(setClosure(cubeCustomNet(), { page: "c2_2", edge: 0 }, "tuck") as CustomNet);
    render(<NetEditor />);
    const closed = middle("c2_1");
    click(stage().querySelector('[data-page="c2_1"]')!);
    return closed;
  };

  it("stands open on a box built by hand as well, and hangs from the next edge with Turn", () => {
    const closed = begin();
    const open = middle("c2_1");
    expect(open[1]).toBeLessThan(closed[1] - 5);
    fireEvent.click(screen.getByRole("button", { name: "Turn closure" }));
    const c = kept().closures![0];
    expect(c.page).not.toBe("c2_2");
    const lid = Object.keys(kept().pages).at(-1)!;
    expect(Math.hypot(...middle(lid).map((v, k) => v - open[k]))).toBeGreaterThan(5);
  });

  it("is dragged on from where it stands, not from where it closes", () => {
    begin();
    const open = middle("c2_1");
    stage().setPointerCapture = () => {};
    const page = stage().querySelector('[data-page="c2_1"]')!;
    fireEvent.pointerDown(page, at(open[0], open[1]));
    fireEvent.pointerMove(stage(), { ...at(open[0] - 5, open[1]), ctrlKey: true });
    // As near upright as a fold goes: 0 is straight on from its wall.
    expect(kept().pages.c2_1.fold).toBeLessThan(20);
    fireEvent.pointerUp(stage(), at(open[0] - 5, open[1]));
  });

  it("a corner of it dragged stays under the pointer", () => {
    begin();
    stage().setPointerCapture = () => {};
    // Its first corner is on the tongue's edge, no wall's.
    const grip = stage().querySelector('[data-corner][data-on="c2_1"] circle')!;
    const [x, y] = [Number(grip.getAttribute("cx")), Number(grip.getAttribute("cy"))];
    const point = grip.closest("[data-corner]")!.getAttribute("data-corner")!;
    const was = kept().points[point];
    fireEvent.pointerDown(grip, at(x, y));
    fireEvent.pointerMove(stage(), { ...at(x + 6, y), ctrlKey: true });
    fireEvent.pointerMove(stage(), { ...at(x + 6, y), ctrlKey: true });
    const now = kept().points[point];
    expect(Math.hypot(now[0] - was[0], now[1] - was[1])).toBeLessThan(15);
    const after = [...stage().querySelectorAll(`[data-corner="${point}"][data-on="c2_1"] circle`)].at(-1)!;
    expect(Number(after.getAttribute("cx"))).toBeCloseTo(x + 6, 0);
    expect(Number(after.getAttribute("cy"))).toBeCloseTo(y, 0);
    fireEvent.pointerUp(stage(), at(x + 6, y));
  });
});

describe("building a template: whole objects", () => {
  beforeEach(() => localStorage.clear());

  const kept = (): CustomNet => JSON.parse(localStorage.getItem(CUSTOM_NET_KEY)!);
  const stage = () => screen.getByLabelText(/, folded$/);
  const to = (clientX: number, clientY: number) => ({ pointerId: 1, pointerType: "mouse", button: 0, clientX, clientY });
  const click = (el: Element) => {
    fireEvent.pointerDown(el, to(10, 10));
    fireEvent.pointerUp(el, to(10, 10));
  };
  const boxBar = () => screen.queryByRole("toolbar", { name: "Box" });
  const yellow = () => screen.queryByRole("toolbar", { name: "Closure" });
  const pull = (side: string) => stage().querySelector(`[data-pull="${side}"]`);
  const pages = () => Object.keys(kept().pages);
  /** Picks `name` in the add menu, then sets it down with a click on the stage. */
  const add = (name: string) => {
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.click(within(screen.getByRole("group", { name: "Objects" })).getByRole("button", { name }));
    fireEvent.pointerDown(stage(), to(30, 30));
    fireEvent.pointerUp(stage(), to(30, 30));
  };
  const begin = (name: string) => {
    start(emptyCustomNet());
    render(<NetEditor />);
    add(name);
  };

  it("offers a page, a cube and the known cartons under Add", () => {
    start(emptyCustomNet());
    render(<NetEditor />);
    expect(screen.queryByRole("group", { name: "Objects" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    const names = within(screen.getByRole("group", { name: "Objects" })).getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(["Page", "Cube", "Tuck box", "Tuck notch box", "Snap-lock box", "Gable box", "Mailer box"]);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Objects" })).toBeNull();
  });

  it("adds a single page as a piece of its own", () => {
    begin("Page");
    expect(pages()).toHaveLength(2);
    expect(kept().objects ?? []).toEqual([]);
    expect(screen.getByRole("toolbar", { name: "Page" })).toBeInTheDocument();
  });

  it("adds a tuck box, picked; pulled at a side its size changes, shown in cm, and undoes as one", () => {
    begin("Tuck box");
    expect(kept().objects).toHaveLength(1);
    expect(kept().objects![0].size).toEqual([50, 30, 80]);
    expect(boxBar()).toBeInTheDocument();
    // Its three measures beside a handle each, its two ends marked.
    for (const [name, value] of [["Width", "5"], ["Depth", "3"], ["Height", "8"]]) expect(screen.getByRole("textbox", { name: `${name} in cm` })).toHaveValue(value);
    expect(stage().querySelectorAll("[data-end-mark]")).toHaveLength(2);

    stage().setPointerCapture = () => {};
    const grip = stage().querySelector('[data-pull="top"] circle')!;
    const [x, y] = [Number(grip.getAttribute("cx")), Number(grip.getAttribute("cy"))];
    fireEvent.pointerDown(grip, to(x, y));
    fireEvent.pointerMove(stage(), to(x, y - 10));
    fireEvent.pointerMove(stage(), to(x, y - 25));
    const [w, d, h] = kept().objects![0].size;
    expect([w, d]).toEqual([50, 30]);
    expect(h).toBeGreaterThan(90);
    expect(h % 5).toBe(0);
    expect(screen.getByText(`${String(h / 10).replace(".", ",")} cm`)).toBeInTheDocument();
    fireEvent.pointerUp(stage(), to(x, y - 25));
    // The pages follow: the front is as high as the box.
    const id = kept().objects![0].id;
    expect(edgeLength(kept(), `${id}-front`, 1)).toBeCloseTo(h);
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(kept().objects![0].size).toEqual([50, 30, 80]);
    expect(boxBar()).toBeInTheDocument();
  });

  it("takes a size typed beside its handle", () => {
    begin("Mailer box");
    const field = screen.getByRole("textbox", { name: "Width in cm" });
    act(() => field.focus());
    fireEvent.change(field, { target: { value: "12,5" } });
    fireEvent.keyDown(field, { key: "Enter" });
    expect(kept().objects![0].size[0]).toBe(125);
  });

  it("swaps its top in the yellow bar, the bottom having its own choices", () => {
    begin("Snap-lock box");
    const id = kept().objects![0].id;
    click(stage().querySelector(`[data-page="${id}-top"]`)!);
    expect(within(yellow()!).getByRole("button", { name: "Closure: Tuck flap" })).toBeInTheDocument();
    fireEvent.click(within(yellow()!).getByRole("button", { name: /^Closure: / }));
    const names = () => within(screen.getByRole("group", { name: "Closures" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(names()).toEqual(["Tuck flap", "Tuck flap notch", "Gable with handle", "Mailer lid"]);
    fireEvent.click(screen.getByRole("button", { name: "Gable with handle" }));
    expect(pages()).toContain(`${id}-handle-a`);
    // Still picked, its bar beside the box's own.
    expect(within(yellow()!).getByRole("button", { name: "Closure: Gable with handle" })).toBeInTheDocument();
    expect(boxBar()).toBeInTheDocument();

    click(stage().querySelector(`[data-flap^="${id}-"][data-end]`)!);
    expect(within(yellow()!).getByRole("button", { name: "Closure: Snap-lock" })).toBeInTheDocument();
    fireEvent.click(within(yellow()!).getByRole("button", { name: /^Closure: / }));
    expect(names()).toEqual(["Snap-lock", "Tuck bottom", "Tuck bottom notch"]);
    fireEvent.click(screen.getByRole("button", { name: "Tuck bottom notch" }));
    expect(kept().objects![0].bottom.kind).toBe("tuck-notch");
    expect(within(yellow()!).getByRole("button", { name: "Closure: Tuck bottom notch" })).toBeInTheDocument();
  });

  it.each(["w0:0", "w0:2"])("offers a mailer's lid on a box lying on its side too, at either end (%s), and puts it on", (end) => {
    start(sleeve());
    render(<NetEditor />);
    click(stage().querySelector(`[data-end="${end}"]`)!);
    fireEvent.click(within(yellow()!).getByRole("button", { name: /^Closure: / }));
    const names = within(screen.getByRole("group", { name: "Closures" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(names).toEqual(["Snap-lock", "Tuck flap", "Tuck flap notch", "Gable with handle", "Mailer lid"]);
    fireEvent.click(screen.getByRole("button", { name: "Mailer lid" }));
    expect(kept().closures!.map((c) => c.kind)).toEqual(["mailer"]);
    expect(within(yellow()!).getByRole("button", { name: "Closure: Mailer lid" })).toBeInTheDocument();
  });

  it("keeps a net's own pages under a mailer's lid, each to be deleted, also after coming back from finishing it", () => {
    const cube = cubeCustomNet();
    start(cube);
    const { unmount } = render(<NetEditor />);
    click(stage().querySelector('[data-page="c2_1"]')!);
    fireEvent.click(within(yellow()!).getByRole("button", { name: /^Closure: / }));
    fireEvent.click(screen.getByRole("button", { name: "Mailer lid" }));
    expect([kept().points, kept().pages]).toEqual([cube.points, cube.pages]);
    unmount();
    render(<NetEditor />);
    click(stage().querySelector('[data-page="c2_1"]')!);
    fireEvent.keyDown(window, { key: "Delete" });
    expect(pages()).toEqual(Object.keys(cube.pages).filter((id) => id !== "c2_1"));
  });

  it("swaps the snap-lock under a copied ticket dispenser, its sides slanting further up, for a tuck bottom", () => {
    start(copyTemplate(getTemplate("ticket-dispenser")!));
    render(<NetEditor />);
    click(stage().querySelector("[data-flap][data-end]")!);
    fireEvent.click(within(yellow()!).getByRole("button", { name: "Closure: Snap-lock" }));
    fireEvent.click(screen.getByRole("button", { name: "Tuck bottom" }));
    expect(within(yellow()!).getByRole("button", { name: "Closure: Tuck bottom" })).toBeInTheDocument();
    expect(kept().closures!.map((c) => c.kind)).toEqual(["tuck"]);
  });

  it("offers no gable or mailer's lid on a top whose walls are no rectangles", () => {
    start(copyTemplate(getTemplate("atm")!));
    render(<NetEditor />);
    click(stage().querySelector('[data-page="top"]')!);
    fireEvent.click(within(yellow()!).getByRole("button", { name: "Closure: Tuck flap" }));
    const names = within(screen.getByRole("group", { name: "Closures" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    expect(names).toEqual(["Tuck flap", "Tuck flap notch"]);
  });

  it("still names a snap-lock kept on top of a box, though it is no choice there any more", () => {
    const cube = cubeCustomNet();
    const net = customToTemplate(cube);
    const box = net.faces.map((f) => boxOf(net, f.id)).find((b) => b)!;
    const [{ face, edge }] = box.ends.find((e) => facing(net, e) === "up")!.edges;
    start(setClosure(cube, { page: face, edge }, "snap") as CustomNet);
    render(<NetEditor />);
    click(stage().querySelector("[data-flap]")!);
    fireEvent.click(within(yellow()!).getByRole("button", { name: "Closure: Snap-lock" }));
    expect(within(screen.getByRole("group", { name: "Closures" })).queryByRole("button", { name: "Snap-lock" })).toBeNull();
  });

  it("shows what closes the end as big as the bar's other icons", () => {
    begin("Tuck box");
    click(stage().querySelector(`[data-page="${kept().objects![0].id}-top"]`)!);
    const icon = (bar: HTMLElement, name: RegExp) => {
      const svg = within(bar).getByRole("button", { name }).querySelector("svg")!;
      return [svg.getAttribute("width"), svg.getAttribute("viewBox"), svg.getAttribute("class")];
    };
    expect(icon(yellow()!, /^Closure: /)).toEqual(icon(boxBar()!, /^Delete top$/));
  });

  it("has one icon whatever closes the end, naming what does", () => {
    start(cubeCustomNet());
    render(<NetEditor />);
    const drawn = () => within(yellow()!).getByRole("button", { name: /^Closure: / }).querySelector("path")!.getAttribute("d");
    // The page it stands on, picked from the start: nothing there to turn.
    expect(within(yellow()!).getByRole("button", { name: "Closure: Plain" })).toBeInTheDocument();
    expect(within(yellow()!).queryByRole("button", { name: "Turn closure" })).toBeNull();
    const icon = drawn();
    click(screen.getAllByRole("button", { name: "Page 1" })[0]);
    fireEvent.keyDown(window, { key: "Delete" });
    click(screen.getAllByRole("button", { name: "Page 2" })[0]);
    click(screen.getByRole("button", { name: "Open end" }));
    expect(within(yellow()!).getByRole("button", { name: "Closure: none" })).toBeInTheDocument();
    expect(drawn()).toBe(icon);
    fireEvent.click(within(yellow()!).getByRole("button", { name: "Closure: none" }));
    fireEvent.click(screen.getByRole("button", { name: "Gable with handle" }));
    expect(within(yellow()!).getByRole("button", { name: "Closure: Gable with handle" })).toBeInTheDocument();
    expect(drawn()).toBe(icon);
  });

  it("takes away what closes the end picked, by its bin or Delete, the box staying", () => {
    begin("Tuck box");
    const id = kept().objects![0].id;
    click(stage().querySelector(`[data-page="${id}-top"]`)!);
    fireEvent.click(within(boxBar()!).getByRole("button", { name: "Delete top" }));
    expect(pages()).not.toContain(`${id}-top`);
    expect(kept().objects![0].top.kind).toBe("open");
    // The end is picked still, to be closed again; nothing more to take away there.
    expect(within(yellow()!).getByRole("button", { name: "Closure: none" })).toBeInTheDocument();
    expect(within(boxBar()!).getByRole("button", { name: "Delete top" })).toBeDisabled();
    fireEvent.keyDown(window, { key: "Delete" });
    expect(kept().objects).toHaveLength(1);

    click(stage().querySelector(`[data-page="${id}-bottom"]`)!);
    fireEvent.keyDown(window, { key: "Delete" });
    expect(kept().objects![0].bottom.kind).toBe("open");
    expect(pages()).toContain(`${id}-front`);
    fireEvent.keyDown(window, { key: "Escape" });
    fireEvent.click(within(boxBar()!).getByRole("button", { name: "Delete box" }));
    expect(kept().objects ?? []).toEqual([]);
  });

  it("offers a gable on a box built by hand too, also with its top taken away, and works it out from there", () => {
    start(cubeCustomNet());
    render(<NetEditor />);
    const choose = () => {
      fireEvent.click(within(yellow()!).getByRole("button", { name: /^Closure: / }));
      return within(screen.getByRole("group", { name: "Closures" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
    };
    // The page it stands on, picked from the start, can't have a handle under it.
    expect(choose()).toEqual(["Snap-lock", "Tuck bottom", "Tuck bottom notch"]);
    click(screen.getAllByRole("button", { name: "Page 1" })[0]);
    fireEvent.keyDown(window, { key: "Delete" });
    expect(pages()).toHaveLength(5);
    click(screen.getAllByRole("button", { name: "Page 2" })[0]);
    click(screen.getByRole("button", { name: "Open end" }));
    expect(choose()).toEqual(["Tuck flap", "Tuck flap notch", "Gable with handle", "Mailer lid"]);
    fireEvent.click(screen.getByRole("button", { name: "Gable with handle" }));
    expect(kept().objects ?? []).toEqual([]);
    expect(kept().closures!.map((c) => c.kind)).toEqual(["gable"]);
    expect(within(yellow()!).getByRole("button", { name: "Closure: Gable with handle" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(pages()).toHaveLength(5);
  });

  it("deletes a gable on a net by its bin, or page by page after coming back, a roof with its handle", () => {
    const cube = cubeCustomNet();
    start(setClosure(cube, { page: "c2_2", edge: 0 }, "gable") as CustomNet);
    const { unmount } = render(<NetEditor />);
    const all = pages();
    const roof = all.find((id) => id.endsWith("roof-a"))!;
    click(stage().querySelector(`[data-page="${roof}"]`)!);
    // The end it closes is picked with it, to be closed another way.
    expect(within(yellow()!).getByRole("button", { name: "Closure: Gable with handle" })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Delete" });
    expect(pages()).toEqual(all.filter((id) => !/(roof|handle)-a$/.test(id)));
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    // A wall takes the flap over it along.
    click(stage().querySelector('[data-page="c1_2"]')!);
    fireEvent.keyDown(window, { key: "Delete" });
    expect(pages()).not.toContain("c1_2");
    expect(pages()).toHaveLength(all.length - 2);
    unmount();

    start(cube);
    render(<NetEditor />);
    click(stage().querySelector('[data-page="c2_1"]')!);
    fireEvent.click(within(yellow()!).getByRole("button", { name: /^Closure: / }));
    fireEvent.click(screen.getByRole("button", { name: "Gable with handle" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete gable" }));
    expect(pages()).toEqual(Object.keys(cube.pages).filter((id) => id !== "c2_1"));
  });

  it("turns what closes an end on to the next wall", () => {
    begin("Tuck box");
    const id = kept().objects![0].id;
    click(stage().querySelector(`[data-page="${id}-top"]`)!);
    fireEvent.click(within(yellow()!).getByRole("button", { name: "Turn closure" }));
    expect(kept().objects![0].top.side).toBe(1);
  });

  /** How high on the stage a page is drawn: the least y of its outline. */
  const topOf = (page: string) => Math.min(...[...stage().querySelector(`[data-page="${page}"] path`)!.getAttribute("d")!.matchAll(/,(-?[\d.e-]+)/g)].map((m) => Number(m[1])));

  it("shows what closes an end standing open while that end is picked, and only then", () => {
    begin("Tuck box");
    const id = kept().objects![0].id;
    const net = localStorage.getItem(CUSTOM_NET_KEY);
    const [lid, front] = [topOf(`${id}-top`), topOf(`${id}-front`)];
    click(stage().querySelector(`[data-page="${id}-top"]`)!);
    expect(topOf(`${id}-top`)).toBeLessThan(lid - 20);
    expect(topOf(`${id}-front`)).toBeCloseTo(front);
    // Only shown so: the net is as it was, and the bottom is closed.
    expect(localStorage.getItem(CUSTOM_NET_KEY)).toBe(net);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(topOf(`${id}-top`)).toBeCloseTo(lid);
  });

  it("turns its snap-lock as the object's own: a click on a flap picks the object, a second one its bottom", () => {
    begin("Snap-lock box");
    const id = kept().objects![0].id;
    const flap = () => stage().querySelector(`[data-flap="${id}-front~2"]`)!;
    fireEvent.keyDown(window, { key: "Escape" });
    click(flap());
    expect(boxBar()).toBeInTheDocument();
    expect(yellow()).toBeNull();
    click(flap());
    expect(flap()).toHaveAttribute("aria-pressed", "true");
    const { bottom } = kept().objects![0];
    fireEvent.click(within(yellow()!).getByRole("button", { name: "Turn closure" }));
    expect(kept().objects![0].bottom).toEqual({ ...bottom, side: (bottom.side + 2) % 4 });
    expect(boxBar()).toBeInTheDocument();
  });

  it("becomes plain pages with Edit freely: a page picks and folds on its own again", () => {
    begin("Tuck box");
    const id = kept().objects![0].id;
    const before = pages();
    expect(stage().querySelectorAll(`[data-corner][data-on^="${id}-"]`)).toHaveLength(0);
    fireEvent.click(within(boxBar()!).getByRole("button", { name: "Edit freely" }));
    expect(kept().objects).toEqual([]);
    expect(pages()).toEqual(before);
    expect(boxBar()).toBeNull();
    expect(pull("top")).toBeNull();
    click(stage().querySelector(`[data-page="${id}-front"]`)!);
    expect(screen.getByRole("toolbar", { name: "Page" })).toBeInTheDocument();
    expect(stage().querySelectorAll(`[data-corner][data-on^="${id}-"]`).length).toBeGreaterThan(0);
  });

  it("is taken away whole by its bin or the Delete key", () => {
    begin("Mailer box");
    const id = kept().objects![0].id;
    fireEvent.click(within(boxBar()!).getByRole("button", { name: "Delete box" }));
    expect(pages()).toHaveLength(1);
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    fireEvent.keyDown(window, { key: "Escape" });
    expect(boxBar()).toBeNull();
    click(stage().querySelector(`[data-page="${id}-front"]`)!);
    fireEvent.keyDown(window, { key: "Delete" });
    expect(pages()).toHaveLength(1);
    expect(boxBar()).toBeNull();
  });

  it("stays whole when every page is picked and deleted", () => {
    begin("Cube");
    fireEvent.keyDown(window, { key: "a", ctrlKey: true });
    fireEvent.keyDown(window, { key: "Delete" });
    expect(pages()).toHaveLength(6);
    expect(kept().objects).toHaveLength(1);
  });
});
