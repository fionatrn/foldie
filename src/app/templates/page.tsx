import type { Metadata } from "next";
import { ViewTransition } from "react";
import { SiteFooter } from "@/components/SiteFooter";
import { TO_HOME, TO_TEMPLATES } from "@/lib/pageTransitions";
import { TemplatePicker } from "./TemplatePicker";

export const metadata: Metadata = { title: "Templates" };

// 05 Templates (Figma "Templates · page"): cream paper, app bar with steps, three panels.
export default function TemplatesPage() {
  return (
    <>
    <ViewTransition
      enter={{ [TO_TEMPLATES]: "paper-in", default: "none" }}
      exit={{ [TO_HOME]: "paper-out", default: "none" }}
      default="none"
    >
      <TemplatePicker />
    </ViewTransition>
    <SiteFooter />
    </>
  );
}
