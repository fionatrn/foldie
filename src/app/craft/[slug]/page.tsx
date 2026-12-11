import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientOnly } from "@/components/ClientOnly";
import { savedId } from "@/lib/finish";
import { TEMPLATES, getTemplate } from "@/lib/templates";
import { CraftingZone } from "./CraftingZone";

export function generateStaticParams() {
  return [...TEMPLATES.map((t) => ({ slug: t.slug })), { slug: "custom" }];
}
// Saved templates live in the browser, each under a slug of its own.
export const dynamicParams = true;

export async function generateMetadata({ params }: PageProps<"/craft/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  return { title: `Craft · ${getTemplate(slug)?.name ?? "Your template"}` };
}

export default async function CraftPage({ params }: PageProps<"/craft/[slug]">) {
  const { slug } = await params;
  if (slug !== "custom" && !savedId(slug) && !getTemplate(slug)) notFound();
  return (
    <ClientOnly>
      <CraftingZone slug={slug} />
    </ClientOnly>
  );
}
