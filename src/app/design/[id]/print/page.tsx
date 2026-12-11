import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { FinishScreen } from "./FinishScreen";

export const metadata: Metadata = { title: "Print & fold" };

export default async function PrintPage({ params }: PageProps<"/design/[id]/print">) {
  const { id } = await params;
  return (
    <ClientOnly>
      <FinishScreen id={id} />
    </ClientOnly>
  );
}
