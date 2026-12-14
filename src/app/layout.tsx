import type { Metadata } from "next";
import { Lora, Nunito, Pacifico, Special_Elite, Sunshiney, Swanky_and_Moo_Moo } from "next/font/google";
import { cursorVariables } from "@/components/cursors";
import { HoverTips } from "@/components/HoverTips";
import "./globals.css";

const sunshiney = Sunshiney({ weight: "400", subsets: ["latin"], variable: "--font-sunshiney" });
const swanky = Swanky_and_Moo_Moo({ weight: "400", subsets: ["latin"], variable: "--font-swanky" });
// The other fonts a text on a page can be set in (see FONTS in lib/design).
// Both come in italic too, so italic text is drawn, not slanted.
const nunito = Nunito({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-nunito" });
const lora = Lora({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-lora" });
const typewriter = Special_Elite({ weight: "400", subsets: ["latin"], variable: "--font-typewriter" });
const pacifico = Pacifico({ weight: "400", subsets: ["latin"], variable: "--font-pacifico" });

export const metadata: Metadata = {
  title: { default: "foldie · print, fold, gift", template: "%s · foldie" },
  description:
    "Design printable folding templates: pick a cube, box or little house, decorate every face, print it true to scale, then cut, fold and glue.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sunshiney.variable} ${swanky.variable} ${nunito.variable} ${lora.variable} ${typewriter.variable} ${pacifico.variable} h-full antialiased`}>
      <head>
        {/* foldie's own cursors, for the styles in globals.css. */}
        <style dangerouslySetInnerHTML={{ __html: cursorVariables() }} />
      </head>
      <body className="flex min-h-full flex-col">
        <div className="mist" aria-hidden />
        {children}
        <HoverTips />
      </body>
    </html>
  );
}
