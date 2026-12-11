import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientOnly } from "@/components/ClientOnly";
import { savedId } from "@/lib/finish";
import { TEMPLATES, getTemplate } from "@/lib/templates";
import { DesignZone } from "../../DesignZone";

export function generateStaticParams() {
  return TEMPLATES.map((t) => ({ template: t.slug }));
}
// Saved templates live in the browser, each under a slug of its own.
export const dynamicParams = true;

export async function generateMetadata({ params }: PageProps<"/design/new/[template]">): Promise<Metadata> {
  const { template } = await params;
  return { title: `Design · ${getTemplate(template)?.name ?? "Your template"}` };
}

// A new design on a template; it is kept, and moves to an address of its own, from its first change.
export default async function NewDesignPage({ params }: PageProps<"/design/new/[template]">) {
  const { template } = await params;
  if (!savedId(template) && !getTemplate(template)) notFound();
  return (
    <ClientOnly>
      <DesignZone at={{ template }} />
    </ClientOnly>
  );
}
