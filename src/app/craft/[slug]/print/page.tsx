import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClientOnly } from "@/components/ClientOnly";
import { TEMPLATES, getTemplate } from "@/lib/templates";
import { FinishScreen } from "./FinishScreen";

export function generateStaticParams() {
  return [...TEMPLATES.map((t) => ({ slug: t.slug })), { slug: "custom" }];
}
export const dynamicParams = false;

export const metadata: Metadata = { title: "Print & fold" };

export default async function PrintPage({ params }: PageProps<"/craft/[slug]/print">) {
  const { slug } = await params;
  if (slug !== "custom" && !getTemplate(slug)) notFound();
  return (
    <ClientOnly>
      <FinishScreen slug={slug} />
    </ClientOnly>
  );
}
