import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { NetEditor } from "./NetEditor";

export const metadata: Metadata = { title: "Create your own template" };

export default function NewTemplatePage() {
  return (
    <ClientOnly>
      <NetEditor />
    </ClientOnly>
  );
}
