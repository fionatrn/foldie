import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { cartonNet, type CartonStyle, type Size } from "@/lib/cartons";
import { finishFrom, finishedTemplate, getSaved, keepCustomNet, savedToTemplate } from "@/lib/finish";
import { PrintSheet } from "../PrintSheet";
import { FoldedSvg } from "./FoldedSvg";
import { NetSvg } from "./NetSvg";

const made = (style: CartonStyle, size: Size) => {
  const net = cartonNet(style, size, { id: "o" });
  return finishedTemplate(net, finishFrom(net));
};

/** What is printed of each style: its flaps by kind, holes, slots and half-moons. */
const STYLES: [CartonStyle, Size, Record<string, number>, { holes?: number; slots?: number; moons?: number }][] = [
  ["cube", [50, 50, 50], { glue: 7 }, {}],
  ["tuck", [50, 30, 80], { glue: 1, tuck: 2, dust: 4 }, {}],
  ["snap", [60, 40, 80], { glue: 1, tuck: 1, dust: 2, snap: 4 }, {}],
  ["gable", [80, 50, 50], { glue: 2, snap: 4 }, { holes: 2 }],
  ["mailer", [90, 70, 25], { wall: 2, tuck: 1, dust: 6 }, { slots: 4 }],
  ["bakery", [80, 80, 35], { glue: 6 }, { moons: 1 }],
];

describe.each(STYLES)("a %s on paper and folded", (style, size, flaps, { holes = 0, slots = 0, moons = 0 }) => {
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
