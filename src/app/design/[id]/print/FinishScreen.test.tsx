import { render, screen } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { DESIGNS_KEY, designKey, printKey } from "@/lib/designs";
import { FinishScreen } from "./FinishScreen";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {}, replace: () => {} }), usePathname: () => "/design/d1/print" }));

beforeEach(() => localStorage.clear());

it("measures the shape as it stands, without the pieces that only lie beside it on the flat net", () => {
  localStorage.setItem(DESIGNS_KEY, JSON.stringify([{ id: "d1", name: "Tickets", template: "ticket-dispenser", created: 1, updated: 1 }]));
  localStorage.setItem(designKey("d1"), "{}");
  localStorage.setItem(printKey("d1"), JSON.stringify({ paper: "a4", scale: 1 }));
  render(<FinishScreen id="d1" />);
  const measures = ["Width", "Depth", "Height"].map((name) => (screen.getByLabelText(`${name} in cm`) as HTMLInputElement).value);
  expect(measures).toEqual(["7", "5", "8.5"]);
});
