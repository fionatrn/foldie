import { describe, expect, it } from "vitest";
import { roomAround, sameRoom, type Box } from "./room";

const EDGE = { left: 24, top: 70, right: 24, bottom: 24 };
const stage: Box = { left: 0, top: 0, right: 1600, bottom: 900 };

describe("room", () => {
  it("leaves only the edges when no card lies over the stage", () => {
    // Small screens: the cards stack under the stage.
    const below: Box = { left: 0, top: 920, right: 1600, bottom: 1300 };
    expect(roomAround(stage, [below], EDGE, 24)).toEqual(EDGE);
  });

  it("gives each card to the side it reaches in from", () => {
    const toolCard: Box = { left: 64, top: 22, right: 484, bottom: 862 };
    const bar: Box = { left: 700, top: 804, right: 1100, bottom: 862 };
    const exportCard: Box = { left: 1300, top: 808, right: 1536, bottom: 862 };
    expect(roomAround(stage, [toolCard, bar, exportCard], EDGE, 24)).toEqual({ left: 508, top: 70, right: 24, bottom: 120 });
  });

  it("follows the cards as the screen changes", () => {
    const narrow: Box = { left: 0, top: 0, right: 1100, bottom: 700 };
    const toolCard: Box = { left: 64, top: 22, right: 484, bottom: 662 };
    const wide = roomAround(stage, [{ ...toolCard, bottom: 862 }], EDGE, 24);
    const small = roomAround(narrow, [toolCard], EDGE, 24);
    expect(small.left).toBe(wide.left);
    expect(sameRoom(small, wide)).toBe(true);
  });
});
