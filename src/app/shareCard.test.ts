import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it, vi } from "vitest";

// Next compiles its fonts at build time: outside a build they are stand-ins.
vi.mock("next/font/google", () => {
  const font = () => ({ variable: "" });
  return { Ballet: font, Montserrat: font, Nunito: font, Pacifico: font, Pinyon_Script: font, Playfair_Display: font, Space_Mono: font, Special_Elite: font, Sunshiney: font, Swanky_and_Moo_Moo: font };
});

import { metadata } from "./layout";

// What WhatsApp, LinkedIn, Slack and the like show when someone shares a link to foldie.
describe("share card", () => {
  it("points at the public address, so the picture loads from outside", () => {
    expect(String(metadata.metadataBase)).toBe("https://foldie.fiona-tran.com/");
  });

  it("names the site and asks for the large picture", () => {
    expect(metadata.openGraph).toMatchObject({ siteName: "foldie", type: "website" });
    expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
  });

  it("has a picture in the size the apps expect, light enough for WhatsApp, with a description", async () => {
    const file = join(__dirname, "opengraph-image.jpg");
    const { width, height } = await sharp(file).metadata();
    expect([width, height]).toEqual([1200, 630]);
    expect(statSync(file).size).toBeLessThan(300_000);
    expect(readFileSync(join(__dirname, "opengraph-image.alt.txt"), "utf8")).toMatch(/foldie/i);
  });
});
