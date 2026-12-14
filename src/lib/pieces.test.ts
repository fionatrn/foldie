import { describe, expect, it } from "vitest";
import { apply, foldTransforms, foldTree, type NetTemplate, type Vec2, type Vec3 } from "./net";
import { DEFAULT_PAPER, fitScale, PAGE_MARGIN, SHEET_FOOT, smallestPaper } from "./paper";
import { addPiece, foldAbout, foldsAgainst, holdStill, inView, movePiece, netPieces, pieceNet, farEdge, placed, turnAbout } from "./pieces";
import { printSheets } from "./sheets";
import { cubeCustomNet, customToTemplate, growPage, removePages, type CustomNet } from "./templates";

const shareEdge = (net: CustomNet, a: string, b: string) => net.pages[a].corners.filter((c) => net.pages[b].corners.includes(c)).length >= 2;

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

/** Every corner of `net` where it stands in the editor, by page. */
const corners3 = (net: CustomNet) => {
  const t = customToTemplate(net);
  const m = placed(t);
  return Object.fromEntries(t.faces.map((f) => [f.id, f.points.map((p) => apply(m.get(f.id)!, [p[0], p[1], 0]))]));
};
const expectSame = (a: Record<string, Vec3[]>, b: Record<string, Vec3[]>) => {
  expect(Object.keys(b).sort()).toEqual(Object.keys(a).sort());
  for (const id of Object.keys(a)) a[id].forEach((p, i) => p.forEach((v, k) => expect(b[id][i][k]).toBeCloseTo(v, 6)));
};
/** Height above the table: the shape stands up out of it towards -z. */
const heights = (net: CustomNet) => Object.values(corners3(net)).flatMap((ps) => ps.map((p) => -p[2]));

describe("placed", () => {
  it("stands a folded cube on the table: its lowest corner on it, none below", () => {
    expect(Math.min(...heights(cubeCustomNet()))).toBeCloseTo(0, 6);
  });

  it("brings a piece turned in the air back down onto the table", () => {
    const net = cubeCustomNet();
    // Turned over a quarter about the x axis and lifted 80 mm: it lands on whatever is lowest now.
    const turned: CustomNet = { ...net, poses: { [net.root]: [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, -80] } };
    expect(Math.min(...heights(turned))).toBeCloseTo(0, 6);
    expect(Math.max(...heights(turned))).toBeCloseTo(50, 6);
  });
});

describe("foldAbout", () => {
  it("lets the page the rest folds round fold about its edge with a neighbour, nothing moving", () => {
    const net = cubeCustomNet();
    const wall = Object.keys(net.pages).find((id) => id !== net.root && shareEdge(net, id, net.root))!;
    const next = foldAbout(net, net.root, wall);
    expect(next.root).not.toBe(net.root);
    expectSame(corners3(net), corners3(next));
  });

  it("does the same for a page of a piece of its own", () => {
    const { net: added, id } = addPiece(cubeCustomNet());
    const grown = growPage(added, id, 1)!.net;
    const other = Object.keys(grown.pages).find((p) => !added.pages[p])!;
    const lifted = { ...grown, pages: { ...grown.pages, [other]: { ...grown.pages[other], fold: 60 } } };
    const root = netPieces(customToTemplate(lifted))[1].root;
    const next = foldAbout(lifted, root, root === id ? other : id);
    expect(netPieces(customToTemplate(next))[1].root).not.toBe(root);
    expectSame(corners3(lifted), corners3(next));
  });
});

/**
 * The cube's net with the rest folding round a side page: a cross whose middle page (c2_2) has a page left, right and above,
 * and below it the page c2_3 with one more under it.
 */
const fromSide = (): CustomNet => ({ ...cubeCustomNet(), root: "c1_2" });

describe("foldsAgainst", () => {
  // A row of three: c1_2, c2_2, c3_2. The middle one runs from x = 100 to 150 and y = 100 to 150, its edges with them down x = 100 and x = 150.
  const row = () => customToTemplate(removePages(cubeCustomNet(), ["c2_1", "c2_3", "c2_4"]));

  it("folds a page about its edge across from where it is gripped, like a sheet lifted by one end", () => {
    expect(foldsAgainst(row(), "c2_2", [105, 125])).toBe("c3_2");
    expect(foldsAgainst(row(), "c2_2", [145, 125])).toBe("c1_2");
  });

  it("takes the farthest edge it shares with another page: the middle of the cross, gripped at its top, folds about its bottom", () => {
    expect(foldsAgainst(customToTemplate(fromSide()), "c2_2", [125, 105])).toBe("c2_3");
  });

  it("an edge page folds about the one edge it shares, wherever it is gripped", () => {
    expect(foldsAgainst(customToTemplate(cubeCustomNet()), "c1_2", [55, 125])).toBe("c2_2");
    expect(foldsAgainst(customToTemplate(cubeCustomNet()), "c1_2", [95, 125])).toBe("c2_2");
  });
});

describe("holdStill", () => {
  it("lets a page fold against the neighbour asked, its own pages with it, nothing moving", () => {
    const net = fromSide();
    const next = holdStill(net, "c2_2", "c2_3");
    expect(foldTree(customToTemplate(next)).get("c2_2")?.parent).toBe("c2_3");
    expectSame(corners3(net), corners3(next));
  });

  it("then shows the angle it is folded at, the same as before", () => {
    const net = fromSide();
    const next = holdStill(net, "c2_2", "c2_3");
    expect(next.pages.c2_2.fold).toBe(90);
  });
});

describe("farEdge", () => {
  it("is the edge of a page across from where it is gripped", () => {
    // c2_2 runs from x = 100 to 150, y = 100 to 150: gripped near its left, its right edge; near its top, its bottom.
    const t = customToTemplate(cubeCustomNet());
    const edgeAt = (i: number) => {
      const pts = t.faces.find((f) => f.id === "c2_2")!.points;
      return [pts[i], pts[(i + 1) % pts.length]];
    };
    expect(edgeAt(farEdge(t, "c2_2", [105, 125])).every((p) => p[0] === 150)).toBe(true);
    expect(edgeAt(farEdge(t, "c2_2", [125, 105])).every((p) => p[1] === 150)).toBe(true);
  });
});

describe("turnAbout", () => {
  /** A lone square page, 50 mm a side, lying on the table beside the cube. */
  const lone = () => addPiece(cubeCustomNet());
  const of = (net: CustomNet, id: string) => corners3(net)[id];

  it("stands a page on its own up about one of its edges: that edge stays on the table, the far one rises", () => {
    const { net, id } = lone();
    const up = turnAbout(net, id, 0, 90);
    const [was, now] = [of(net, id), of(up, id)];
    // Edge 0 runs from corner 0 to corner 1: they stay put.
    for (const i of [0, 1]) was[i].forEach((v, k) => expect(now[i][k]).toBeCloseTo(v, 6));
    expect(now.map((p) => -p[2]).sort((a, b) => a - b)).toEqual([0, 0, 50, 50].map((h) => expect.closeTo(h, 6)));
  });

  it("turned all the way over, it lies on the table again on the far side of that edge", () => {
    const { net, id } = lone();
    const over = of(turnAbout(net, id, 0, 180), id);
    expect(over.every((p) => Math.abs(p[2]) < 1e-6)).toBe(true);
    const was = of(net, id);
    // Mirrored across edge 0: corner 3 now lies as far beyond it as it lay before it.
    expect(over[3][1]).toBeCloseTo(2 * was[0][1] - was[3][1], 6);
  });

  it("turns the whole piece, the others staying where they are", () => {
    const { net, id } = lone();
    const turned = turnAbout(net, id, 0, 90);
    for (const page of Object.keys(net.pages).filter((p) => p !== id)) expectSame({ [page]: of(net, page) }, { [page]: of(turned, page) });
  });
});

describe("movePiece", () => {
  it("moves one piece over the table by the given mm, leaving its flat net and the other pieces as they are", () => {
    const { net, id } = addPiece(cubeCustomNet());
    const moved = movePiece(net, id, [5, -3]);
    expect(moved.points).toEqual(net.points);
    const [was, now] = [corners3(net), corners3(moved)];
    for (const [page, ps] of Object.entries(was)) {
      const by = page === id ? [5, -3, 0] : [0, 0, 0];
      ps.forEach((p, i) => p.forEach((v, k) => expect(now[page][i][k]).toBeCloseTo(v + by[k], 6)));
    }
  });

  it("moves the whole piece when given any page of it", () => {
    const net = cubeCustomNet();
    const [a, b] = Object.keys(net.pages);
    const [was, now] = [corners3(net), corners3(movePiece(net, b, [10, 0]))];
    was[a].forEach((p, i) => expect(now[a][i][0]).toBeCloseTo(p[0] + 10, 6));
  });
});
