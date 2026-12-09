import type { Metadata } from "next";
import { TemplatePicker } from "./TemplatePicker";

export const metadata: Metadata = { title: "Templates" };

// 05 Templates (Figma "Templates · page"): cream paper, app bar with steps, three panels.
export default function TemplatesPage() {
  return <TemplatePicker />;
}
