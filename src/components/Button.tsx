import Link from "next/link";
import type { ComponentProps } from "react";

const base =
  "inline-flex items-center justify-center gap-2 rounded-full px-5 py-2 text-[17px] transition-[background-color,color,transform] active:translate-y-px disabled:opacity-40 disabled:pointer-events-none";
const variants = {
  primary: "bg-ink text-paper hover:bg-dusk",
  quiet: "border border-ink/25 bg-paper/80 text-ink hover:border-dusk hover:text-dusk",
  ghost: "text-ink-soft hover:text-dusk",
};
export type Variant = keyof typeof variants;

export function Button({
  variant = "quiet",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type="button" className={`${base} ${variants[variant]} ${className}`} {...props} />;
}

export function ButtonLink({
  variant = "quiet",
  className = "",
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={`${base} ${variants[variant]} ${className}`} {...props} />;
}
