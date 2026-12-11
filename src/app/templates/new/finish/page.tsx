import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { FinishTemplate } from "./FinishTemplate";

export const metadata: Metadata = { title: "Finish your template" };

export default function FinishTemplatePage() {
  return (
    <ClientOnly>
      <FinishTemplate />
    </ClientOnly>
  );
}
