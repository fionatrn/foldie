import { describe, expect, it } from "vitest";
import { colourAt, colourOf, cssToHex } from "./eyedropper";

describe("cssToHex", () => {
  it("reads hex and rgb colours as #RRGGBB", () => {
    expect(cssToHex("#2e7d5b")).toBe("#2E7D5B");
    expect(cssToHex("#abc")).toBe("#AABBCC");
    expect(cssToHex("rgb(46, 125, 91)")).toBe("#2E7D5B");
    expect(cssToHex("rgba(46, 125, 91, 0.5)")).toBe("#2E7D5B");
    expect(cssToHex("rgb(46 125 91 / 1)")).toBe("#2E7D5B");
  });

  it("finds no colour in none, see-through or a pattern", () => {
    for (const c of ["none", "transparent", "rgba(0, 0, 0, 0)", "url(#dots)", "", null]) expect(cssToHex(c)).toBeNull();
  });
});

describe("colourOf", () => {
  it("takes the colour behind an element without its own", () => {
    document.body.innerHTML = `<div style="background-color: rgb(46, 125, 91)"><span>hi</span></div>`;
    expect(colourOf(document.querySelector("span"))).toBe("#2E7D5B");
  });

  it("takes an SVG shape's fill over what is behind it", () => {
    document.body.innerHTML = `<div style="background-color: #fff"><svg><rect fill="#c0ffee"/></svg></div>`;
    expect(colourOf(document.querySelector("rect"))).toBe("#C0FFEE");
  });

  it("looks through a see-through shade to the colour under it", () => {
    document.body.innerHTML = `<div style="background-color: #c0ffee"><svg><g fill="#123456"><rect fill="#000000" fill-opacity="0.16"/></g></svg></div>`;
    expect(colourOf(document.querySelector("rect"))).toBe("#C0FFEE");
  });
});

describe("colourAt", () => {
  it("takes the topmost solid colour at a point, under any shade over it", () => {
    document.body.innerHTML = `<svg><rect id="page" fill="#c0ffee"/><rect id="shade" fill="#000000" fill-opacity="0.16"/></svg>`;
    const at = (id: string) => document.getElementById(id)!;
    document.elementsFromPoint = () => [at("shade"), at("page"), document.body];
    expect(colourAt(10, 10, at("shade"))).toBe("#C0FFEE");
  });
});

describe("colourOf, hidden art", () => {
  it("passes over a shape inside a hidden group", () => {
    document.body.innerHTML = `<div style="background-color: #c0ffee"><svg><g opacity="0"><rect fill="#000000"/></g></svg></div>`;
    expect(colourOf(document.querySelector("rect"))).toBe("#C0FFEE");
  });
});
