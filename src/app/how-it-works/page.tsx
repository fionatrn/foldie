import type { Metadata } from "next";
import { ButtonLink } from "@/components/Button";
import { SiteNav } from "@/components/SiteNav";

export const metadata: Metadata = { title: "How it works" };

const STEPS = [
  ["Choose a template", "A cube, a gift box, a little house… or draw your own net, page by page, fold by fold."],
  ["Craft", "Give every page a colour, a pattern, a photo or a few words. Photos turn themselves so they stand upright once folded."],
  ["Print", "True to scale on A4. Solid lines are for cutting, dashed lines for folding."],
  ["Fold & gift", "Cut, fold, glue the tabs inside. Done in ten minutes."],
];

export default function HowItWorks() {
  return (
    <>
      <SiteNav />
      <main className="mx-auto w-full max-w-3xl flex-1 px-6 pb-24">
        <h1 className="mt-6 font-display text-6xl">How it works</h1>
        <ol className="sheet mt-10 space-y-8 rounded-[6px] p-8 sm:p-10">
          {STEPS.map(([title, text], i) => (
            <li key={title} className="flex gap-5">
              <span className="font-display text-4xl leading-none text-dusk">{i + 1}</span>
              <div>
                <p className="text-2xl">{title}</p>
                <p className="mt-1 text-ink-soft">{text}</p>
              </div>
            </li>
          ))}
        </ol>
        <ButtonLink href="/templates" variant="primary" className="mt-10 px-8 py-3 text-xl">
          Get started <span aria-hidden>→</span>
        </ButtonLink>
      </main>
    </>
  );
}
