import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import Home from "./page";

// The router is Next's boundary: pretend we are on "/".
vi.mock("next/navigation", () => ({ usePathname: () => "/" }));

// The page ships two layouts (Figma composition for md+, stacked for phones);
// CSS picks one, jsdom renders both, so assertions hold for every copy.

describe("home page", () => {
  it("sends you to the templates with Get started", () => {
    render(<Home />);
    const buttons = screen.getAllByRole("link", { name: /get started/i });
    expect(buttons.length).toBeGreaterThan(0);
    for (const b of buttons) expect(b).toHaveAttribute("href", "/templates");
  });

  it("has the logo linking home and three text links", () => {
    render(<Home />);
    expect(screen.getByRole("link", { name: "foldie home" })).toHaveAttribute("href", "/");
    const nav = screen.getByRole("navigation");
    const links = Array.from(nav.querySelectorAll("a")).map((a) => [a.textContent, a.getAttribute("href")]);
    expect(links).toEqual([
      ["Templates", "/templates"],
      ["How it works", "/how-it-works"],
      ["About", "/about"],
    ]);
  });

  it("headlines with Print, fold, gift! and labels the template and the folded cube", () => {
    render(<Home />);
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings.length).toBeGreaterThan(0);
    for (const h of headings) expect(h).toHaveAccessibleName("Print, fold, gift!");
    expect(screen.getByText("your template")).toBeInTheDocument();
    expect(screen.getByText("folded")).toBeInTheDocument();
  });

  it("lets you turn the folded cube, hinting at it until you do", () => {
    render(<Home />);
    const [cube] = screen.getAllByRole("img", { name: /folded cube/i });
    expect(cube).toHaveAttribute("tabindex", "0");
    const turned = cube.firstElementChild as HTMLElement;
    const before = turned.style.transform;
    const hints = screen.getAllByRole("img", { name: "Drag to turn" }).length;
    fireEvent.keyDown(cube, { key: "ArrowRight" });
    expect(turned.style.transform).not.toBe(before);
    expect(screen.queryAllByRole("img", { name: "Drag to turn" })).toHaveLength(hints - 1);
  });

  it("marks no nav link as the current page on home", () => {
    render(<Home />);
    const nav = screen.getByRole("navigation");
    expect(nav.querySelector("[aria-current]")).toBeNull();
  });
});
