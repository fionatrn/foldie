import type { Metadata } from "next";
import { ClientOnly } from "@/components/ClientOnly";
import { DesignZone } from "../DesignZone";

export const metadata: Metadata = { title: "Design" };

// A design kept in this browser, by its id: nothing about it is known on the server.
export default async function DesignPage({ params }: PageProps<"/design/[id]">) {
  const { id } = await params;
  return (
    <ClientOnly>
      <DesignZone at={{ id }} />
    </ClientOnly>
  );
}
