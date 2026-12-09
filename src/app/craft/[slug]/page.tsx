import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientOnly } from "@/components/ClientOnly";
import { TEMPLATES, getTemplate } from "@/lib/templates";
import { CraftingZone } from "./CraftingZone";

export function generateStaticParams() {
  return [...TEMPLATES.map((t) => ({ slug: t.slug })), { slug: "custom" }];
}
export const dynamicParams = false;

export async function generateMetadata({ params }: PageProps<"/craft/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: `Craft · ${getTemplate(slug)?.name ?? "Your template"}` };
}

export default async function CraftPage({ params }: PageProps<"/craft/[slug]">) {
  const { slug } = await params;
  if (slug !== "custom" && !getTemplate(slug)) notFound();
  return (
    <ClientOnly>
      <CraftingZone slug={slug} />
    </ClientOnly>
  );
}
