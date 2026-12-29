import { describe, expect, it } from "vitest";
import { inkOn, type FaceDesign } from "@/lib/design";
import { pageInk } from "./FaceArt";

const page = (image?: string): FaceDesign => ({ fill: "#FFFFFF", pattern: "none", elements: [], image });

describe("pageInk", () => {
  it("is white over a photo that hides the page", () => {
    expect(pageInk(page("data:image/jpeg;base64,AAAA"))).toBe("#FFFFFF");
  });

  it("suits the page's colour where a see-through photo lets it show", () => {
    expect(inkOn("#FFFFFF")).not.toBe("#FFFFFF");
    expect(pageInk(page("data:image/webp;base64,AAAA"))).toBe(inkOn("#FFFFFF"));
  });
});
