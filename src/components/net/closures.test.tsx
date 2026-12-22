import { cleanup, render } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { cartonNet } from "@/lib/cartons";
import { setClosure, turnClosure } from "@/lib/closures";
import type { Design } from "@/lib/design";
import { finishFrom, finishedTemplate, getSaved, keepCustomNet, savedToTemplate } from "@/lib/finish";
import { apply, foldTransforms, type NetTemplate, type Vec2, type Vec3 } from "@/lib/net";
import { turnObjectEnd } from "@/lib/objects";
import { sleeve } from "@/lib/testNets";
import { cubeCustomNet, type CustomNet } from "@/lib/templates";
import { PrintSheet } from "../PrintSheet";
import { FoldedSvg } from "./FoldedSvg";

const snapped = setClosure(sleeve(), { page: "w0", edge: 2 }, "snap") as CustomNet;
const made = () => finishedTemplate(snapped, finishFrom(snapped));

const points = (el: Element): Vec2[] => el.getAttribute("points")!.trim().split(/\s+/).map((p) => p.split(",").map(Number) as Vec2);
/** The printed outline of the flap on wall `id`. */
const flap = (root: Element, id: string) => points(root.querySelector(`[data-flap="${id}:2"] polyline`)!);

describe("a snap-lock bottom on the print sheet", () => {
  it("cuts the four flaps solid, each folding along its wall's edge, with no line where the tongue starts", () => {
    const { container } = render(<PrintSheet net={made()} design={{}} />);
    const flaps = [...container.querySelectorAll(`[data-kind="snap"]`)];
    expect(flaps).toHaveLength(4);
    for (const f of flaps) {
      const lines = f.querySelectorAll("polyline");
      expect(lines).toHaveLength(1);
      expect(lines[0]).not.toHaveAttribute("stroke-dasharray");
      expect(container.querySelector(`[data-edge="${f.getAttribute("data-flap")}"]`)).toHaveAttribute("data-fold");
    }
  });

  it("prints flaps that lock: folded, recess, tongue and hooks meet at the two corners of the recess", () => {
    const { container } = render(<PrintSheet net={made()} design={{}} />);
    const net = made();
    // Folded square to its wall, a flap `d` mm out from the edge lies `d` mm in over the opening.
    const t = foldTransforms(net, 1);
    const folded = (id: string): Vec3[] => {
      const m = t.get(id)!;
      return flap(container, id).map(([x, y]) => {
        const [px, py, pz] = apply(m, [x, 60, 0]);
        // Into the box: against the wall's printed side.
        return [px - m[2] * (y - 60), py - m[6] * (y - 60), pz - m[10] * (y - 60)];
      });
    };
    const near = (ps: Vec3[], q: Vec3) => Math.min(...ps.map((p) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])));
    const [notch, tongue, one, other] = ["w0", "w2", "w1", "w3"].map(folded);
    // The recess's corners: 25 mm in from either end of the wall and 25 mm out.
    const corners = notch.filter((_, i) => {
      const [x, y] = flap(container, "w0")[i];
      return Math.abs(y - 85) < 0.01 && (Math.abs(x - 25) < 0.01 || Math.abs(x - 55) < 0.01);
    });
    expect(corners).toHaveLength(2);
    for (const c of corners) {
      expect(near(tongue, c)).toBeLessThan(0.6);
      expect(Math.min(near(one, c), near(other, c))).toBeLessThan(0.01);
    }
  });

  it("prints a tuck flap's page with its tongue and dust flaps", () => {
    const net = setClosure(sleeve(), { page: "w0", edge: 2 }, "tuck") as CustomNet;
    const { container } = render(<PrintSheet net={finishedTemplate(net, finishFrom(net))} design={{}} />);
    expect(container.querySelectorAll(`[data-kind="tuck"]`)).toHaveLength(1);
    expect(container.querySelectorAll(`[data-kind="dust"]`)).toHaveLength(2);
    expect(container.querySelectorAll(`[data-kind="glue"]`)).toHaveLength(1);
  });
});

describe("a turned closure on the print sheet", () => {
  // A tuck box 50 × 30 × 80 mm: its walls in a row from the left, the back 0–50, the left side –80, the front –130, the right –160.
  const WALLS = { back: 25, left: 65, front: 105, right: 145 };
  /** Which wall each printed tongue and dust flap is over or under, the top's and the bottom's. */
  const printed = (net: CustomNet) => {
    const { container } = render(<PrintSheet net={finishedTemplate(net, finishFrom(net))} design={{}} />);
    const on = (kind: string) => {
      const names = [...container.querySelectorAll(`[data-kind="${kind}"] polyline`)].map((el) => {
        const ps = points(el);
        const [x, y] = [0, 1].map((k) => (Math.min(...ps.map((p) => p[k])) + Math.max(...ps.map((p) => p[k]))) / 2);
        return `${y < 40 ? "top" : "bottom"} ${Object.entries(WALLS).find(([, at]) => Math.abs(at - x) < 5)?.[0]}`;
      });
      return names.sort();
    };
    const found = { tongues: on("tuck"), dust: on("dust") };
    cleanup();
    return found;
  };
  const turned = (net: CustomNet, end: "top" | "bottom", times: number) => Array.from({ length: times }).reduce<CustomNet>((n) => turnObjectEnd(n, "o", end), net);
  const sides = ["bottom left", "bottom right", "top left", "top right"];

  it("top and bottom hang from opposite walls to start with, and from the same one once either is turned round", () => {
    const box = cartonNet("tuck", [50, 30, 80]);
    expect(printed(box)).toEqual({ tongues: ["bottom front", "top back"], dust: sides });
    expect(printed(turned(box, "top", 2))).toEqual({ tongues: ["bottom front", "top front"], dust: sides });
    expect(printed(turned(turned(box, "top", 2), "bottom", 2))).toEqual({ tongues: ["bottom back", "top front"], dust: sides });
  });

  it("the dust flaps go with it, onto the walls either side", () => {
    const box = turned(cartonNet("tuck", [50, 30, 80]), "top", 1);
    expect(printed(box)).toEqual({ tongues: ["bottom front", "top left"], dust: ["bottom left", "bottom right", "top back", "top front"] });
  });

  it("so does the page of a box built by hand", () => {
    const at = { page: "w0", edge: 2 };
    const net = turnClosure(setClosure(sleeve([50, 30, 50, 30]), at, "tuck") as CustomNet, at) as CustomNet;
    const { tongues, dust } = printed(net);
    expect(tongues).toEqual(["bottom left"]);
    expect(dust).toEqual(["bottom back", "bottom front"]);
  });
});

describe("a snap-lock bottom on the folded shape", () => {
  const show = (net: NetTemplate, { progress = 1, pitch = -40, yaw = 20, design = {} }: { progress?: number; pitch?: number; yaw?: number; design?: Design } = {}) => {
    const { container } = render(<FoldedSvg net={net} design={design} idPrefix="f" yaw={yaw} pitch={pitch} progress={progress} />);
    const side = (id: string) => container.querySelector<HTMLElement>(`[data-side="${id}"]`)!;
    return { side, layer: (id: string) => Number(side(id).style.zIndex) };
  };
  /** Its flaps from inside the box out: short ones, the tongue through the recess, the flap with the recess, the one with the tongue. */
  const OUT = ["w1~2", "w2~2~tongue", "w0~2", "w2~2"];

  it("stacks the flaps in the order they fold in, from outside and from inside", () => {
    // The sleeve's root wall lies on the table: its ends are seen from the front and from the back.
    const orders = [0, 20, 160, 180, 200, 340].map((yaw) => {
      const { layer } = show(made(), { yaw, pitch: 10 });
      const seen = [...OUT].sort((a, b) => layer(a) - layer(b));
      cleanup();
      return seen.join();
    });
    expect(new Set(orders)).toEqual(new Set([OUT.join(), [...OUT].reverse().join()]));
  });

  it("prints the flaps in their walls' colours", () => {
    const { side } = show(made(), { progress: 0, pitch: -60, design: { w2: { fill: "#F6C1CC", pattern: "none", elements: [] } } });
    expect(side("w2~2").innerHTML).toContain("#F6C1CC");
    expect(side("w2~2~tongue").innerHTML).toContain("#F6C1CC");
  });
});

describe("a closed end kept with the template", () => {
  beforeEach(() => localStorage.clear());

  it("comes back with it: its flaps on the template as designed and printed", () => {
    const kept = keepCustomNet(snapped)!;
    const t = savedToTemplate(getSaved(kept.id!)!);
    expect(t.tabs.filter((x) => x.kind === "snap")).toHaveLength(4);
  });

  it("is worked out afresh where the end was changed since", () => {
    const kept = keepCustomNet(cubeCustomNet())!;
    const now = setClosure(kept, { page: "c2_2", edge: 0 }, "tuck") as CustomNet;
    expect(finishFrom(now).tabs.filter((x) => x.kind === "dust")).toHaveLength(2);
  });
});
