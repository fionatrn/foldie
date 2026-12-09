import type { Metadata } from "next";
import { ButtonLink } from "@/components/Button";
import { SiteNav } from "@/components/SiteNav";

export const metadata: Metadata = { title: "About" };

export default function About() {
  return (
    <>
      <SiteNav />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 pb-24">
        <h1 className="mt-6 font-display text-6xl">About foldie</h1>
        <div className="sheet mt-10 space-y-4 rounded-[6px] p-8 text-[19px] sm:p-10">
          <p>
            foldie turns a sheet of paper into a small object worth giving: a photo cube, a box for a ring, a little
            house for someone&apos;s new flat.
          </p>
          <p className="text-ink-soft">
            Everything happens in your browser. Your designs and photos stay on this device and are never uploaded.
          </p>
        </div>
        <ButtonLink href="/templates" variant="primary" className="mt-10 px-8 py-3 text-xl">
          Get started <span aria-hidden>→</span>
        </ButtonLink>
      </main>
    </>
  );
}
