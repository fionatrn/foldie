import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { cartonNet, type CartonStyle, type Size } from "@/lib/cartons";
import { finishFrom, finishedTemplate, getSaved, keepCustomNet, savedToTemplate } from "@/lib/finish";
import { getTemplate } from "@/lib/templates";
import { PrintSheet } from "../PrintSheet";
import { FoldedSvg } from "./FoldedSvg";
import { NetSvg } from "./NetSvg";

const made = (style: CartonStyle, size: Size) => {
  const net = cartonNet(style, size, { id: "o" });
  return finishedTemplate(net, finishFrom(net));
};

/** What is printed of each style: its flaps by kind, holes, slots and half-moons. */
const STYLES: [CartonStyle, Size, Record<string, number>, { holes?: number; slits?: number; slots?: number; moons?: number }][] = [
  ["cube", [50, 50, 50], { glue: 7 }, {}],
  ["tuck", [50, 30, 80], { glue: 1, tuck: 2, dust: 4 }, {}],
  ["tuck-notch", [50, 30, 80], { glue: 1, tuck: 2, dust: 4 }, {}],
  ["snap", [60, 40, 80], { glue: 1, tuck: 1, dust: 2, snap: 4 }, {}],
  ["gable", [90, 60, 30], { glue: 1, snap: 4 }, { holes: 2, slits: 2 }],
  ["mailer", [90, 70, 25], { wall: 2, tuck: 1, dust: 4 }, { slots: 4 }],
  ["bakery", [80, 80, 35], { glue: 6 }, { moons: 1 }],
];

describe.each(STYLES)("a %s on paper and folded", (style, size, flaps, { holes = 0, slits = 0, slots = 0, moons = 0 }) => {
  beforeEach(() => localStorage.clear());

  const count = (root: Element) => {
    const kinds: Record<string, number> = {};
    for (const f of root.querySelectorAll("[data-flap][data-kind]")) kinds[f.getAttribute("data-kind")!] = (kinds[f.getAttribute("data-kind")!] ?? 0) + 1;
    return kinds;
  };

  it("prints its own flaps, holes and locks", () => {
    const net = made(style, size);
    const { container } = render(<PrintSheet net={net} design={{}} />);
    expect(count(container)).toEqual(flaps);
    expect(net.windows ?? []).toHaveLength(holes);
    expect(net.slots ?? []).toHaveLength(slits);
    expect((net.locks ?? []).filter((l) => l.width)).toHaveLength(slots);
    expect(net.moons ?? []).toHaveLength(moons);
  });

  it("prints at true scale: an mm of the drawing is an mm of paper, the front as wide and high as the box", () => {
    const { container } = render(<PrintSheet net={made(style, size)} design={{}} />);
    const svg = container.querySelector("svg")!;
    const [, , w, h] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    expect(svg).toHaveAttribute("width", `${w}mm`);
    expect(svg).toHaveAttribute("height", `${h}mm`);
    const front = made(style, size).faces.find((f) => f.id === "o-front")!.points;
    const long = (i: number) => Math.hypot(front[(i + 1) % 4][0] - front[i][0], front[(i + 1) % 4][1] - front[i][1]);
    expect([long(0), long(1)].map((v) => Math.round(v * 100) / 100)).toEqual([size[0], size[2]]);
  });

  it("is kept as that style: its template folds and lies flat with every page and flap it has", () => {
    const kept = keepCustomNet(cartonNet(style, size, { id: "o" }))!;
    const saved = getSaved(kept.id!)!;
    expect(saved.net.objects).toMatchObject([{ style, size }]);
    const net = savedToTemplate(saved);
    const flat = render(<NetSvg net={net} design={{}} idPrefix="n" />);
    expect(count(flat.container)).toEqual(flaps);
    flat.unmount();
    const { container } = render(<FoldedSvg net={net} design={{}} idPrefix="f" yaw={20} pitch={-60} progress={0} />);
    const sides = [...container.querySelectorAll("[data-side]")].map((s) => s.getAttribute("data-side"));
    for (const f of net.faces) expect(sides).toContain(f.id);
  });
});

it("a gable's handles and leaning flaps show round as they are cut, folded through each other too", () => {
  const net = made("gable", [90, 60, 30]);
  const { container } = render(<FoldedSvg net={net} design={{}} idPrefix="f" yaw={20} pitch={-60} />);
  for (const id of ["o-handle-a", "o-handle-b", "o-gable-a", "o-gable-b"]) {
    // Straight, the handle is drawn with 12 strokes and the flap with 4; each round corner takes several more.
    const strokes = [...container.querySelectorAll(`[data-side="${id}"]`)].flatMap((side) => [
      ...[...side.querySelectorAll("path[vector-effect]")].map((p) => p.getAttribute("d")!.split("M").length - 1),
      ...[...side.querySelectorAll("polygon[data-outline]")].map((p) => p.getAttribute("points")!.split(" ").length),
    ]);
    expect(strokes.reduce((a, b) => a + b, 0), id).toBeGreaterThan(id.includes("handle") ? 30 : 10);
  }
});

it("a gable's handle hole is outlined over the parts of the handle it is cut in, not under them", () => {
  const net = made("gable", [90, 60, 30]);
  const { container } = render(<FoldedSvg net={net} design={{}} idPrefix="f" yaw={20} pitch={-60} />);
  for (const id of ["o-handle-a", "o-handle-b"]) {
    const parts = [...container.querySelectorAll<HTMLElement>(`[data-side="${id}"]`)];
    const holding = parts.filter((p) => p.querySelector("[data-window]"));
    expect(holding, id).toHaveLength(1);
    const at = (p: HTMLElement) => Number(p.style.zIndex);
    expect(at(holding[0]), id).toBeGreaterThan(Math.min(...parts.map(at)));
  }
});

describe("a box with double side walls, its lid closed", () => {
  // As Fiona's own box is: its lid a page like any other, not said to lie over the walls.
  const mailer = getTemplate("mailer-box")!;
  const own = { ...mailer, faces: mailer.faces.map((f) => ({ ...f, layer: undefined })) };

  it.each([-150, -60, -25, 25, 60, 150])("has the lid over the rims of both walls, seen from %i°", (yaw) => {
    const { container } = render(<FoldedSvg net={own} design={{}} idPrefix="f" yaw={yaw} />);
    const layer = (id: string) => Number(container.querySelector<HTMLElement>(`[data-side="${id}"]`)!.style.zIndex);
    expect({ left: layer("left~left~3") < layer("lid"), right: layer("right~right~1") < layer("lid") }).toEqual({ left: true, right: true });
  });
});
