import { describe, expect, it } from "vitest";
import { apply, foldTransforms, type NetTemplate, type Vec2 } from "./net";
import { DEFAULT_PAPER, fitScale, PAGE_MARGIN, SHEET_FOOT, smallestPaper } from "./paper";
import { addPiece, inView, movePiece, netPieces, pieceNet } from "./pieces";
import { printSheets } from "./sheets";
import { cubeCustomNet, customToTemplate } from "./templates";

const square = (x: number, y: number, s = 10): Vec2[] => [
  [x, y],
  [x + s, y],
  [x + s, y + s],
  [x, y + s],
];

/** Two separate pieces: a base with a wall (left), and a lone card off to the right. */
const twoPieces: NetTemplate = {
  slug: "two",
  name: "Two",
  blurb: "",
  root: "base",
  faces: [
    { id: "base", name: "Base", points: square(0, 0) },
    { id: "wall", name: "Wall", points: square(0, -10) },
    { id: "card", name: "Card", points: square(40, 0) },
  ],
  tabs: [],
};

describe("netPieces", () => {
  it("finds the separate pieces of a net, the one with the base first", () => {
    const pieces = netPieces(twoPieces);
    expect(pieces.map((p) => p.faces)).toEqual([["base", "wall"], ["card"]]);
    expect(pieces.map((p) => p.root)).toEqual(["base", "card"]);
  });

  it("names each piece; the net's own list of pieces names their roots", () => {
    expect(netPieces(twoPieces).map((p) => p.name)).toEqual(["Piece 1", "Piece 2"]);
    const named = { ...twoPieces, pieces: [{ root: "card", name: "Sign" }] };
    expect(netPieces(named).map((p) => p.name)).toEqual(["Piece 1", "Sign"]);
  });

  it("sees a one-piece net as one piece", () => {
    const one = { ...twoPieces, faces: twoPieces.faces.slice(0, 2) };
    expect(netPieces(one)).toHaveLength(1);
  });
});

/** Where point p of page `face` ends up once folded, rounded to 0.01 mm. */
const at = (net: NetTemplate, face: string, p: Vec2) =>
  apply(foldTransforms(net, 1).get(face)!, [p[0], p[1], 0]).map((v) => Math.round(v * 100) / 100 + 0);
/** The way page `face`'s printed side faces once folded. */
const facing = (net: NetTemplate, face: string) => {
  const m = foldTransforms(net, 1).get(face)!;
  return [m[2], m[6], m[10]].map((v) => Math.round(v * 1000) / 1000 + 0);
};

describe("mounted pieces", () => {
  it("lays a card flat on the page it is glued to, printed side out, its middle on the point given", () => {
    const net = { ...twoPieces, pieces: [{ root: "card", on: { face: "wall", at: [5, -5] as Vec2 } }] };
    expect(facing(net, "card")).toEqual(facing(net, "wall"));
    const middle = at(net, "card", [45, 5]);
    const onWall = at(net, "wall", [5, -5]);
    // A hair off the wall, on its printed side, so it shows in front of it.
    const lift = middle.map((v, i) => v - onWall[i]);
    const n = facing(net, "wall");
    expect(lift.reduce((s, v, i) => s + v * n[i], 0)).toBeGreaterThan(0);
    expect(Math.hypot(...lift)).toBeLessThan(0.5);
  });

  it("stands a box on the page it is glued to: its base printed side down against the page, its walls rising away from it", () => {
    const sign: NetTemplate = {
      ...twoPieces,
      faces: [...twoPieces.faces.slice(0, 2), { id: "foot", name: "Foot", points: square(40, 0) }, { id: "post", name: "Post", points: square(40, -10) }],
      pieces: [{ root: "foot", on: { face: "base", at: [5, 5], stand: true } }],
    };
    // The base faces down (its print outside, under the shape); the foot lies on it facing up, into it.
    expect(facing(sign, "foot")).toEqual(facing(sign, "base").map((v) => -v + 0));
    // The post rises below the base, on the base's outside, away from the wall.
    const wallTop = at(sign, "wall", [5, -10]);
    const postTop = at(sign, "post", [45, -10]);
    expect(Math.sign(postTop[2])).toBe(-Math.sign(wallTop[2]));
  });

  it("turns and tilts a piece: a strip leaning out of a slot, from its top edge", () => {
    const net = {
      ...twoPieces,
      pieces: [{ root: "card", on: { face: "wall", at: [5, -5] as Vec2, from: [45, 0] as Vec2, tilt: 90 } }],
    };
    // Its top edge sits on the point given; tilted square, its foot stands straight out of the wall.
    const top = at(net, "card", [45, 0]);
    expect(Math.hypot(...top.map((v, i) => v - at(net, "wall", [5, -5])[i]))).toBeLessThan(0.5);
    const out = at(net, "card", [45, 10]).map((v, i) => v - at(net, "wall", [5, -5])[i]);
    const n = facing(net, "wall");
    expect(Math.round(out.reduce((s, v, i) => s + v * n[i], 0))).toBe(10);
  });
});

/** A net of lone rectangles w × h mm, each a piece of its own, laid in a row. */
const cards = (...sizes: [number, number][]): NetTemplate => {
  let x = 0;
  return {
    slug: "cards",
    name: "Cards",
    blurb: "",
    root: "c0",
    tabs: [],
    faces: sizes.map(([w, h], i) => {
      const points: Vec2[] = [[x, 0], [x + w, 0], [x + w, h], [x, h]];
      x += w + 30;
      return { id: `c${i}`, name: `Card ${i}`, points };
    }),
  };
};
/** The printable area of A4, in mm. */
const A4: [number, number] = [210 - PAGE_MARGIN * 2, 297 - PAGE_MARGIN * 2];

/** Each placed piece's outline on its sheet, as [x0, y0, x1, y1]. */
const rects = (net: NetTemplate, sheets: ReturnType<typeof printSheets>) =>
  sheets.map((sheet) => sheet.pieces.map((p) => [p.x, p.y, p.x + p.w, p.y + p.h]));

describe("pieceNet", () => {
  it("is one piece of a net on its own, with only its own pages and tabs", () => {
    const net = { ...twoPieces, tabs: [{ face: "wall", edge: 1 }, { face: "card", edge: 0 }] };
    const card = pieceNet(net, "card");
    expect(card.root).toBe("card");
    expect(card.faces.map((f) => f.id)).toEqual(["card"]);
    expect(card.tabs).toEqual([{ face: "card", edge: 0 }]);
  });
});

describe("printSheets", () => {
  it("prints pieces that fit together on one sheet", () => {
    const sheets = printSheets(cards([80, 60], [80, 60], [60, 40]), 1, DEFAULT_PAPER);
    expect(sheets).toHaveLength(1);
    expect(sheets[0].pieces.map((p) => p.root).sort()).toEqual(["c0", "c1", "c2"]);
  });

  it("never splits a piece over two sheets: what does not fit beside the others goes on the next", () => {
    const sheets = printSheets(cards([170, 200], [150, 150]), 1, DEFAULT_PAPER);
    expect(sheets.map((s) => s.pieces.map((p) => p.root))).toEqual([["c0"], ["c1"]]);
    for (const [x0, y0, x1, y1] of rects(cards(), sheets).flat()) {
      expect(x0).toBeGreaterThanOrEqual(0);
      expect(y0).toBeGreaterThanOrEqual(0);
      expect(x1).toBeLessThanOrEqual(A4[0]);
      expect(y1).toBeLessThanOrEqual(A4[1]);
    }
  });

  it("turns a piece where that saves a sheet, and keeps pieces apart", () => {
    // A long strip goes down the side of a wide card only when turned upright.
    const net = cards([120, 270], [250, 40]);
    const sheets = printSheets(net, 1, DEFAULT_PAPER);
    expect(sheets).toHaveLength(1);
    expect(sheets[0].pieces.find((p) => p.root === "c1")!.turned).toBe(true);
    const [a, b] = rects(net, sheets)[0];
    const apart = a[2] <= b[0] || b[2] <= a[0] || a[3] <= b[1] || b[3] <= a[1];
    expect(apart).toBe(true);
  });

  it("nests a piece into the room an odd-shaped one leaves free, not only beside its outline's box", () => {
    // An L: a bar along the top, a leg down the left. The card goes in the corner the L leaves free.
    const net: NetTemplate = {
      slug: "nest",
      name: "Nest",
      blurb: "",
      root: "l",
      tabs: [],
      faces: [
        { id: "l", name: "L", points: [[0, 0], [190, 0], [190, 60], [60, 60], [60, 270], [0, 270]] },
        { id: "card", name: "Card", points: square(300, 0, 110).map(([x, y]) => [x, (y * 150) / 110] as Vec2) },
      ],
    };
    const sheets = printSheets(net, 1, DEFAULT_PAPER);
    expect(sheets).toHaveLength(1);
    const card = sheets[0].pieces.find((p) => p.root === "card")!;
    const [x0, y0, x1, y1] = [card.x, card.y, card.x + card.w, card.y + card.h];
    // Clear of the L's bar and leg, with room to cut between, and on the sheet.
    const l = sheets[0].pieces.find((p) => p.root === "l")!;
    const bar = [l.x, l.y, l.x + 190, l.y + 60];
    const leg = [l.x, l.y, l.x + 60, l.y + 270];
    for (const [a0, b0, a1, b1] of [bar, leg]) expect(x0 >= a1 + 2 || y0 >= b1 + 2 || x1 <= a0 - 2 || y1 <= b0 - 2).toBe(true);
    expect(x1).toBeLessThanOrEqual(A4[0]);
    expect(y1).toBeLessThanOrEqual(A4[1] - SHEET_FOOT);
  });

  it("prints at scale: the same pieces twice the size take more sheets", () => {
    const net = cards([80, 60], [80, 60], [60, 40]);
    expect(printSheets(net, 2, DEFAULT_PAPER).length).toBeGreaterThan(1);
  });
});

describe("printing size", () => {
  it("prints a net of pieces as large as its biggest piece goes on one sheet, not the whole net laid out", () => {
    // Laid out in a row the net is 330 mm wide; each piece is at most 140 mm.
    const net = cards([140, 100], [100, 100], [30, 30]);
    expect(fitScale(net, DEFAULT_PAPER)).toBeCloseTo(Math.min(A4[0] / 100, (A4[1] - SHEET_FOOT) / 140), 5);
    expect(smallestPaper(net, 1)?.id).toBe("a5");
  });
});

describe("addPiece", () => {
  it("adds a square page beside a custom net, a piece of its own that folds by itself", () => {
    const net = cubeCustomNet();
    const { net: next, id } = addPiece(net);
    const template = customToTemplate(next);
    const pieces = netPieces(template);
    expect(pieces).toHaveLength(2);
    expect(pieces[1].faces).toEqual([id]);
    // Clear of the net: to its right, with room to cut between.
    const right = Math.max(...Object.values(net.points).map((p) => p[0]));
    expect(Math.min(...next.pages[id].corners.map((c) => next.points[c][0]))).toBeGreaterThan(right);
    // It gets no glue tabs from the other piece.
    expect(template.tabs.filter((t) => t.face === id)).toEqual([]);
  });
});

describe("inView", () => {
  const net: NetTemplate = {
    slug: "t",
    name: "T",
    blurb: "",
    root: "a",
    faces: [
      { id: "a", name: "A", points: square(0, 0) },
      { id: "b", name: "B", points: square(10, 0) },
      { id: "c", name: "C", points: square(40, 0) },
    ],
    tabs: [{ face: "c", edge: 0 }],
    pieces: [{ root: "c", name: "Loose", flatOnly: true }],
  };

  it("shows every piece while the net lies flat", () => {
    expect(inView(net, 0)).toBe(net);
  });

  it("leaves a flat-only piece out once folding starts, with its flaps", () => {
    const shown = inView(net, 0.3);
    expect(shown.faces.map((f) => f.id)).toEqual(["a", "b"]);
    expect(shown.tabs).toEqual([]);
  });
});

describe("movePiece", () => {
  it("moves every corner of one piece by the given mm, and nothing of the others", () => {
    const { net, id } = addPiece(cubeCustomNet());
    const moved = movePiece(net, id, [5, -3]);
    for (const c of net.pages[id].corners) {
      expect(moved.points[c]).toEqual([net.points[c][0] + 5, net.points[c][1] - 3]);
    }
    const others = Object.entries(net.pages).filter(([page]) => page !== id).flatMap(([, p]) => p.corners);
    for (const c of others) expect(moved.points[c]).toEqual(net.points[c]);
  });

  it("moves the whole piece when given any page of it", () => {
    const net = cubeCustomNet();
    const [a, b] = Object.keys(net.pages);
    const moved = movePiece(net, b, [10, 0]);
    for (const c of net.pages[a].corners) expect(moved.points[c]).toEqual([net.points[c][0] + 10, net.points[c][1]]);
  });
});
