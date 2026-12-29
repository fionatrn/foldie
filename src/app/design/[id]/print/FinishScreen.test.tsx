import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DESIGNS_KEY, designKey, printKey } from "@/lib/designs";
import { FinishScreen } from "./FinishScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/design/d1/print" }));

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("measures the shape as it stands, without the pieces that only lie beside it on the flat net", () => {
  localStorage.setItem(DESIGNS_KEY, JSON.stringify([{ id: "d1", name: "Tickets", template: "ticket-dispenser", created: 1, updated: 1 }]));
  localStorage.setItem(designKey("d1"), "{}");
  localStorage.setItem(printKey("d1"), JSON.stringify({ paper: "a4", scale: 1 }));
  render(<FinishScreen id="d1" />);
  const measures = ["Width", "Depth", "Height"].map((name) => (screen.getByLabelText(`${name} in cm`) as HTMLInputElement).value);
  expect(measures).toEqual(["7", "5", "8.5"]);
});

it("puts the site's own pictures into the SVG file, so they show wherever it is opened", async () => {
  localStorage.setItem(DESIGNS_KEY, JSON.stringify([{ id: "d1", name: "Cake", template: "cake-slice", created: 1, updated: 1 }]));
  localStorage.setItem(designKey("d1"), JSON.stringify({ lid: { fill: "#FFFFFF", pattern: "none", image: "/examples/cake-slice/lid.jpg", elements: [] } }));
  vi.stubGlobal("fetch", async () => ({ ok: true, blob: async () => new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" }) }));
  let saved: Blob | undefined;
  URL.createObjectURL = (b) => ((saved = b as Blob), "blob:x");
  URL.revokeObjectURL = () => {};
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});

  render(<FinishScreen id="d1" />);
  await userEvent.click(screen.getByRole("button", { name: /svg/i }));
  await waitFor(() => expect(saved).toBeDefined());
  const svg = await new Promise<string>((done) => {
    const r = new FileReader();
    r.onload = () => done(String(r.result));
    r.readAsText(saved!);
  });
  expect(svg).toContain("base64,AQID");
  expect(svg).not.toContain("/examples/");
});

it("prints a deck of cards at their true size, not as large as they go on the paper", () => {
  localStorage.setItem(DESIGNS_KEY, JSON.stringify([{ id: "d1", name: "Cards", template: "card-deck", created: 1, updated: 1 }]));
  localStorage.setItem(designKey("d1"), "{}");
  render(<FinishScreen id="d1" />);
  const measures = ["Width", "Depth", "Height"].map((name) => (screen.getByLabelText(`${name} in cm`) as HTMLInputElement).value);
  expect([...measures].sort()).toEqual(["1.8", "6.5", "9.1"]);
  expect(screen.getByRole("button", { name: "Original" })).toHaveAttribute("aria-pressed", "true");
});
