import type { Metadata } from "next";
import { SiteFooter } from "@/components/SiteFooter";
import { DesignShelf } from "./DesignShelf";

export const metadata: Metadata = { title: "Your designs" };

// Every design kept in this browser, on the templates page's cream paper.
export default function DesignsPage() {
  return (
    <>
      <DesignShelf />
      <SiteFooter />
    </>
  );
}
