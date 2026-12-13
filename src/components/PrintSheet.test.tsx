import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { finishedTemplate } from "@/lib/finish";
import { CREASE_RED } from "@/lib/lines";
import { cubeCustomNet } from "@/lib/templates";
import { PrintSheet } from "./PrintSheet";

const cube = finishedTemplate(cubeCustomNet(), { tabs: [], sides: {} });

describe("PrintSheet", () => {
  it("prints the folds in the fold's blue", () => {
    const { container } = render(<PrintSheet net={cube} design={{}} />);
    expect(container.querySelector("[data-fold]")).toHaveAttribute("stroke", "#6A83A3");
  });

  it("prints the folds in red when the creases are asked for apart", () => {
    const { container } = render(<PrintSheet net={cube} design={{}} redCreases />);
    expect(container.querySelector("[data-fold]")).toHaveAttribute("stroke", CREASE_RED);
  });
});
