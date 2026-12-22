import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CUSTOM_NET_KEY } from "@/lib/design";
import { cubeCustomNet, emptyCustomNet, type CustomNet } from "@/lib/templates";
import { edgeLength } from "@/lib/lengths";
import { NetEditor } from "./NetEditor";

vi.mock("next/navigation", () => ({ usePathname: () => "/templates/new", useRouter: () => ({ push: vi.fn() }) }));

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
    expect(edgeLength(kept(), one.root, 2)).toBeCloseTo(75);
    // Still picked, showing its new length.
    expect(screen.getByRole("textbox", { name: "Length in cm" })).toHaveValue("7,5");
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(edgeLength(kept(), one.root, 0)).toBe(50);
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
