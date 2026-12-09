import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "./Logo";
import { Steps } from "./Steps";

/** Compact top bar for the working screens: logo, progress, actions. */
export function StudioBar({
  step,
  stepHrefs,
  onStep,
  actions,
}: {
  step: number;
  stepHrefs?: (string | undefined)[];
  onStep?: (index: number) => void;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-3 px-6 py-4 sm:px-10">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <Link href="/" aria-label="foldie home">
          <Logo height={40} />
        </Link>
        <Steps current={step} hrefs={stepHrefs} onStep={onStep} />
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
