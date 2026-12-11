import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientOnly } from "@/components/ClientOnly";
import { savedId } from "@/lib/finish";
import { TEMPLATES, getTemplate } from "@/lib/templates";
import { FinishScreen } from "./FinishScreen";

export function generateStaticParams() {
  return [...TEMPLATES.map((t) => ({ slug: t.slug })), { slug: "custom" }];
}
// Saved templates live in the browser, each under a slug of its own.
export const dynamicParams = true;

export const metadata: Metadata = { title: "Print & fold" };

export default async function PrintPage({ params }: PageProps<"/craft/[slug]/print">) {
  const { slug } = await params;
  if (slug !== "custom" && !savedId(slug) && !getTemplate(slug)) notFound();
  return (
    <ClientOnly>
      <FinishScreen slug={slug} />
    </ClientOnly>
  );
}
