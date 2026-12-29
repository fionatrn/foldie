import { describe, expect, it } from "vitest";
import { BLANK_FACE, normalizeDesign, patternColours, type PatternId } from "./design";
import type { Face } from "./net";
import { artBox, markColour, pagePattern, type Mark } from "./patterns";

const page = (w: number, h: number): Face => ({ id: "p", name: "P", points: [[0, 0], [w, 0], [w, h], [0, h]] });
const NEW: PatternId[] = ["fawn", "zebra", "tiger", "arcs", "leopard", "little-stars", "bands", "piped", "fade"];

/** The box (mm, about the page's middle) that some marks' points take. */
const reach = (marks: Mark[]) => {
  const n = marks.flatMap((m) => m.d.match(/-?\d*\.?\d+/g)!.map(Number));
  const [xs, ys] = [n.filter((_, i) => i % 2 === 0), n.filter((_, i) => i % 2)];
  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), foot: Math.max(...ys) };
};

describe("the patterns with colours of their own", () => {
  it.each(NEW)("%s goes on over a page of any size, to each of its sides", (id) => {
    for (const [w, h] of [[30, 90], [60, 60], [280, 40]]) {
      const r = reach(pagePattern(id, page(w, h)));
      // A pattern of single marks may end its last mark's gap short of the side.
      expect(r.left).toBeLessThan(-w / 2 + 8);
      expect(r.right).toBeGreaterThan(w / 2 - 8);
      expect(r.top).toBeLessThan(-h / 2 + 8);
      expect(r.foot).toBeGreaterThan(h / 2 - 8);
    }
  });

  it("fade from the page's very top to its very foot, on a triangle too", () => {
    const triangle: Face = { id: "t", name: "T", points: [[30, 0], [60, 50], [0, 50]] };
    for (const [face, top, foot] of [[page(20, 100), -50, 50], [page(80, 30), -15, 15], [triangle, -100 / 3, 50 / 3]] as [Face, number, number][]) {
      const design = { ...BLANK_FACE, fill: "#FFFFFF", pattern: "fade" as const, inks: ["#000000"] };
      const bands = pagePattern("fade", face).map((m) => ({ top: Math.min(...m.d.match(/-?\d*\.?\d+/g)!.map(Number).filter((_, i) => i % 2)), colour: markColour(m, patternColours(design).map((c) => c.css)) }));
      expect(bands[0].top).toBeLessThanOrEqual(top);
      expect(bands[0].colour).toBe("#FFFFFF");
      expect(bands.at(-1)!.colour).toBe("#000000");
      // The last tone starts right above the foot, and no tone below it.
      expect(bands.at(-1)!.top).toBeLessThan(foot);
      expect(bands.at(-1)!.top).toBeGreaterThan(foot - (foot - top) * 0.05);
    }
  });

  it("give a fawn one dark back, and a wide page more, evenly apart and as far from either side", () => {
    const backs = (w: number) => {
      // The darkest band of each back, by its middle.
      const dark = pagePattern("fawn", page(w, 40)).filter((m) => m.ink === 2).at(-1)!;
      const xs = dark.d.split(/(?=M)/).map((d) => { const r = reach([{ d }]); return Math.round((r.left + r.right) / 2); });
      return [...new Set(xs)].filter((x) => Math.abs(x) < w / 2).sort((a, b) => a - b);
    };
    expect(backs(40)).toEqual([0]);
    expect(backs(80)).toEqual([0]);
    expect(backs(120)).toEqual([-30, 30]);
    expect(backs(180)).toEqual([-60, 0, 60]);
  });
});

describe("a pattern turned on its page", () => {
  it.each([...NEW, "awning", "dots", "lattice"] as PatternId[])("%s still goes on over the whole page, to each of its sides", (id) => {
    for (const turn of [90, 180, -90, 30])
      for (const [w, h] of [[30, 90], [280, 40]]) {
        const r = reach(pagePattern(id, page(w, h), turn));
        expect(r.left).toBeLessThan(-w / 2 + 8);
        expect(r.right).toBeGreaterThan(w / 2 - 8);
        expect(r.top).toBeLessThan(-h / 2 + 8);
        expect(r.foot).toBeGreaterThan(h / 2 - 8);
      }
  });

  it("runs the way it is turned, clockwise: a fade's top goes to the right after a quarter", () => {
    const last = pagePattern("fade", page(80, 30), 90).at(-1)!;
    // The second colour ends up at the far left, from top to foot.
    expect(reach([last]).right).toBeLessThan(-38);
    expect(reach([last]).top).toBeLessThanOrEqual(-15);
    expect(reach([last]).foot).toBeGreaterThanOrEqual(15);
  });

  it("comes back from a stored design, a broken turn left out", () => {
    const read = (patternTurn: unknown) => normalizeDesign({ p: { fill: "#FFFFFF", pattern: "zebra", elements: [], patternTurn } }, [page(10, 10)]).p;
    expect(read(90).patternTurn).toBe(90);
    for (const broken of ["90", null, undefined]) expect(read(broken)).not.toHaveProperty("patternTurn");
  });
});

describe("a page's box about its art's middle", () => {
  it("is lopsided on a triangle, whose middle is not its box's", () => {
    const b = artBox({ id: "t", name: "T", points: [[30, 0], [60, 60], [0, 60]] });
    expect([b.x, b.y, b.w, b.h]).toEqual([-30, -40, 60, 60]);
  });
});

describe("the colours in use on a page", () => {
  it("are the page's own and one for each colour of its pattern", () => {
    expect(patternColours({ ...BLANK_FACE, pattern: "none" }).map((c) => c.name)).toEqual(["Page"]);
    expect(patternColours({ ...BLANK_FACE, fill: "#F4B6C4", pattern: "zebra" }).map((c) => [c.name, c.hex])).toEqual([["Page", "#F4B6C4"], ["Stripes", "#93374D"]]);
    expect(patternColours({ ...BLANK_FACE, pattern: "bands" })).toHaveLength(4);
  });

  it("take the picked ones where there are any, the others staying as they were", () => {
    const design = { ...BLANK_FACE, pattern: "leopard" as const, inks: [null, "#112233"] };
    expect(patternColours(design).map((c) => c.hex)).toEqual(["#FFFFFF", "#B27F5B", "#112233"]);
  });

  it("leave an older pattern the ink that suits its page until one is picked", () => {
    expect(patternColours({ ...BLANK_FACE, fill: "#3A3836", pattern: "dots" })[1].css).toBe("rgba(255,255,255,0.75)");
    expect(patternColours({ ...BLANK_FACE, pattern: "dots", inks: ["#F4B6C4"] })[1].css).toBe("#F4B6C4");
  });

  it("stay as they were on pages from before hearts and checks had colours of their own", () => {
    expect(patternColours({ ...BLANK_FACE, pattern: "hearts" })[1].css).toBe("#6A83A3");
    // The checks were a faint 35 % of the ink, and are now drawn in full.
    expect(patternColours({ ...BLANK_FACE, pattern: "checks" })[1].css).toBe("#CBD4DF");
    // So were the awning at 90 % and the stripes at 80 %, all in one colour.
    expect(patternColours({ ...BLANK_FACE, pattern: "awning" })[1].css).toBe("#798FAC");
    const stripes = patternColours({ ...BLANK_FACE, pattern: "stripes" }).map((c) => c.css);
    expect(stripes).toEqual(["#FFFFFF", "#889CB5"]);
    expect(new Set(pagePattern("stripes", page(40, 40)).map((m) => markColour(m, stripes)))).toEqual(new Set(["#889CB5"]));
    expect(pagePattern("checks", page(40, 40)).every((m) => m.opacity === undefined)).toBe(true);
  });

  it("come back from a stored design, broken ones left out", () => {
    const read = (inks: unknown) => normalizeDesign({ p: { fill: "#FFFFFF", pattern: "zebra", elements: [], inks } }, [page(10, 10)]).p;
    expect(read(["#112233"]).inks).toEqual(["#112233"]);
    expect(read([null, "red", 4, "#112233"]).inks).toEqual([null, null, null, "#112233"]);
    expect(read("red")).not.toHaveProperty("inks");
    expect(read(undefined)).not.toHaveProperty("inks");
  });
});

describe("the hearts", () => {
  const page: Face = { id: "a", name: "", points: [[0, 0], [60, 0], [60, 60], [0, 60]] };
  const boxes = (id: "hearts" | "dots") =>
    pagePattern(id, page).map(({ d }) => {
      const n = d.match(/-?\d*\.?\d+/g)!.map(Number);
      const [xs, ys] = [n.filter((_, i) => i % 2 === 0), n.filter((_, i) => i % 2)];
      return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2, w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    });

  it("sit where the polka dots sit, all upright and of one size", () => {
    const [hearts, dots] = [boxes("hearts"), boxes("dots")];
    expect(hearts).toHaveLength(dots.length);
    hearts.forEach((h, i) => {
      expect(Math.hypot(h.x - dots[i].x, h.y - dots[i].y)).toBeLessThan(0.1);
      expect(h.w).toBeCloseTo(hearts[0].w, 1);
      expect(h.h).toBeCloseTo(hearts[0].h, 1);
    });
  });
});

describe("the tiger", () => {
  it("has its stripes run up to the right, as the zebra's do", () => {
    /** Which way a pattern's shapes lie: below 0 up to the right, above 0 down to the right. */
    const lean = (id: "tiger" | "zebra") => {
      const ink = id === "tiger" ? 2 : 1;
      let sum = 0;
      for (const m of pagePattern(id, { id: "a", name: "", points: [[0, 0], [72, 0], [72, 72], [0, 72]] })) {
        if ((m.ink ?? 1) !== ink) continue;
        for (const shape of m.d.split(/(?=M)/)) {
          const n = (shape.match(/-?\d*\.?\d+/g) ?? []).map(Number);
          for (let i = 2; i + 1 < n.length; i += 2) sum += (n[i] - n[i - 2]) * (n[i + 1] - n[i - 1]);
        }
      }
      return Math.sign(sum);
    };
    expect(lean("zebra")).toBe(-1);
    expect(lean("tiger")).toBe(-1);
  });
});
