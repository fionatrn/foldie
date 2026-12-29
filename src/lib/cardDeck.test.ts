import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { isFlap, withFlaps } from "./flaps";
import { apply, artFrame, foldedSize, foldTransforms, netBounds, type Vec3 } from "./net";
import { PAPERS } from "./paper";
import { inView, netPieces } from "./pieces";
import { printSheets } from "./sheets";
import { EXAMPLE_DESIGNS, getTemplate, TEMPLATES } from "./templates";

const deck = () => getTemplate("card-deck")!;
const BOX = ["front", "back", "left", "right", "lid", "base"];
const cards = () => deck().faces.filter((f) => !BOX.includes(f.id));

describe("the card deck", () => {
  it("is a box and the 52 cards that go in it, each cut out on its own", () => {
    expect(cards()).toHaveLength(52);
    expect(netPieces(deck())).toHaveLength(53);
    expect(new Set(cards().map((c) => c.name)).size).toBe(52);
    expect(cards().map((c) => c.name)).toEqual(expect.arrayContaining(["Ace of hearts", "10 of clubs", "Queen of diamonds", "King of spades"]));
  });

  it("has a tuck flap at both ends of its box, the notch in the front, across from the lid", () => {
    const box = deck().tabs.filter((t) => BOX.includes(t.face));
    expect(box.map((t) => `${t.face} ${t.kind ?? "glue"}`).sort()).toEqual(["base tuck", "left dust", "left dust", "lid tuck", "right dust", "right dust", "right glue"]);
    expect(deck().profiles).toEqual([{ face: "front", edge: 0, profile: "thumb" }]);
  });

  it("measures as its closed box does, whatever shows beside it", () => {
    const size = foldedSize(inView(deck(), 1));
    expect([...size].sort((a, b) => a - b)).toEqual([18, 65, 91]);
    // Room for a card, and for 52 of them on 0.3 mm paper.
    const { w, h } = netBounds({ ...deck(), faces: [cards()[0]], tabs: [] });
    expect([65 - w, 91 - h].every((play) => play >= 2 && play <= 4)).toBe(true);
    expect(18).toBeGreaterThan(52 * 0.3);
  });

  it("shows the box open once folded, two cards coming out of it and others lying around it", () => {
    const net = withFlaps(inView(deck(), 1));
    const t = foldTransforms(net, 1);
    const at = (id: string): Vec3[] => net.faces.find((f) => f.id === id)!.points.map((p) => apply(t.get(id)!, [p[0], p[1], 0]));
    const shown = net.faces.filter((f) => !BOX.includes(f.id) && !isFlap(f.id)).map((f) => f.id);
    expect(shown.length).toBeGreaterThanOrEqual(8);
    // The box lies on its back, z = 0, its front 18 mm above (up is -z).
    for (const p of at("front")) expect(p[2]).toBeCloseTo(-18);
    const inBox = shown.filter((id) => at(id).every((p) => p[0] > -1 && p[0] < 66));
    expect(inBox).toHaveLength(2);
    for (const id of inBox) {
      for (const p of at(id)) expect(p[2] < 0 && p[2] > -18).toBe(true);
      // Partly in it, partly out of its open end.
      expect(Math.min(...at(id).map((p) => p[1]))).toBeLessThan(-20);
      expect(Math.max(...at(id).map((p) => p[1]))).toBeGreaterThan(30);
    }
    // Printed side up, all of them.
    for (const id of shown) expect(t.get(id)![10], id).toBeCloseTo(-1);
  });

  it("prints nine cards to an A4 sheet at its true size, seven sheets with the box", () => {
    const a4 = PAPERS.find((p) => p.id === "a4")!;
    const sheets = printSheets(deck(), 1, a4);
    expect(sheets).toHaveLength(7);
    expect(Math.max(...sheets.map((s) => s.pieces.length))).toBe(9);
    expect(sheets.flatMap((s) => s.pieces)).toHaveLength(53);
  });

  it("is on the shelf, after the others", () => {
    expect(TEMPLATES.at(-1)!.name).toBe("Card deck");
  });
});

describe("the card deck's example design", () => {
  const design = () => EXAMPLE_DESIGNS["card-deck"];

  it("has a picture over each card, 26 of them on two cards each, never of one rank or suit", () => {
    const on = new Map<string, string[]>();
    for (const c of cards()) {
      const { image, photo } = design()[c.id];
      expect(image, c.id).toMatch(/^\/examples\/card-deck\/[\w-]+\.jpg$/);
      expect(existsSync(`public${image}`), image).toBe(true);
      expect(photo, "left to cover the card").toBeUndefined();
      on.set(image!, [...(on.get(image!) ?? []), c.id]);
    }
    expect(on.size).toBe(26);
    for (const ids of on.values()) {
      const [a, b, ...more] = ids.map((id) => id.split("-"));
      expect(more).toEqual([]);
      expect(a[0]).not.toBe(b[0]);
      expect(a[1]).not.toBe(b[1]);
    }
  });

  it("says its rank with its suit beneath in two corners, the lower one upside down, and nothing more", () => {
    const card = cards().find((c) => c.name === "10 of spades")!;
    const { elements } = design()[card.id];
    expect(elements.map((e) => (e.kind === "text" ? e.text : e.kind === "sticker" && e.sticker))).toEqual(["10", "suit-spade", "10", "suit-spade"]);
    const [rank, suit, rank2, suit2] = elements;
    const { w, h } = artFrame(card);
    expect(rank.x).toBeLessThan(-w / 4);
    expect(rank.y).toBeLessThan(-h / 3);
    expect(suit.x).toBeCloseTo(rank.x);
    expect(suit.y).toBeGreaterThan(rank.y);
    expect([rank2.x, rank2.y, rank2.rotate]).toEqual([-rank.x, -rank.y, 180]);
    expect([suit2.x, suit2.y, suit2.rotate]).toEqual([-suit.x, -suit.y, 180]);
    // Each of its own, to pick on its own.
    const ids = Object.values(design()).flatMap((p) => p.elements.map((e) => e.id));
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("has a box in recycled paper, its name in blue low on its front and the suits on its back", () => {
    for (const id of ["front", "back", "left", "right"]) expect(design()[id].image, id).toBe("/examples/card-deck/box.jpg");
    expect(existsSync("public/examples/card-deck/box.jpg")).toBe(true);
    for (const id of ["lid", "base"]) expect(design()[id]).toMatchObject({ fill: "#8B8B89", elements: [] });
    const [words] = design().front.elements;
    expect(words).toMatchObject({ kind: "text", text: "your \ncard game", color: "#6A83A3", font: "round", bold: true });
    expect(words.y).toBeGreaterThan(91 * 0.35);
    expect(design().back.elements.map((e) => e.kind === "sticker" && [e.sticker, e.color])).toEqual(
      ["heart", "club", "diamond", "spade"].map((suit) => [`suit-${suit}`, "#6A83A3"]),
    );
  });
});
