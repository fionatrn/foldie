import { render, screen } from "@testing-library/react";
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

  it("marks no nav link as the current page on home", () => {
    render(<Home />);
    const nav = screen.getByRole("navigation");
    expect(nav.querySelector("[aria-current]")).toBeNull();
  });
});
