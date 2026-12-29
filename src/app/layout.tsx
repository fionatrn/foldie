import type { Metadata } from "next";
import { Ballet, Montserrat, Nunito, Pacifico, Pinyon_Script, Playfair_Display, Space_Mono, Special_Elite, Sunshiney, Swanky_and_Moo_Moo } from "next/font/google";
import { cursorVariables } from "@/components/cursors";
import { HoverTips } from "@/components/HoverTips";
import "./globals.css";

const sunshiney = Sunshiney({ weight: "400", subsets: ["latin"], variable: "--font-sunshiney" });
const swanky = Swanky_and_Moo_Moo({ weight: "400", subsets: ["latin"], variable: "--font-swanky" });
// The other fonts a text on a page can be set in (see FONTS in lib/design).
// Both come in italic too, so italic text is drawn, not slanted.
const nunito = Nunito({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-nunito" });
const playfair = Playfair_Display({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-playfair" });
const typewriter = Special_Elite({ weight: "400", subsets: ["latin"], variable: "--font-typewriter" });
const pacifico = Pacifico({ weight: "400", subsets: ["latin"], variable: "--font-pacifico" });
// Not preloaded: the browser fetches these once a text or the font list shows them.
const montserrat = Montserrat({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-montserrat", preload: false });
const spaceMono = Space_Mono({ weight: ["400", "700"], subsets: ["latin"], style: ["normal", "italic"], variable: "--font-space-mono", preload: false });
const pinyon = Pinyon_Script({ weight: "400", subsets: ["latin"], variable: "--font-pinyon", preload: false });
const ballet = Ballet({ weight: "400", subsets: ["latin"], variable: "--font-ballet", preload: false });

export const metadata: Metadata = {
  // Apps that preview a shared link need the picture's full address (opengraph-image.jpg beside this file).
  metadataBase: new URL("https://foldie.fiona-tran.com"),
  title: { default: "foldie · print, fold, gift", template: "%s · foldie" },
  description:
    "Design printable folding templates: pick a box, photo booth or gingerbread house, decorate every face, print it true to scale, then cut, fold and glue.",
  // Title and description of the card come from the page itself.
  openGraph: { siteName: "foldie", type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image" },
};

/**
 * A box 100vh high drawn at zoom 0.5: where it still fills the window, this browser leaves viewport units
 * out of zoom, so --svh and --vw (globals.css) need not undo it. Runs before the first paint.
 */
const VIEWPORT_ZOOM_PROBE = `(function(){var d=document.documentElement,p=document.createElement("div");p.style.cssText="position:fixed;top:0;left:0;width:1px;height:100vh;zoom:0.5;visibility:hidden;pointer-events:none";d.appendChild(p);if(p.getBoundingClientRect().height>innerHeight*0.75)d.style.setProperty("--vh-zoom","1");p.remove()})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" suppressHydrationWarning className={`${sunshiney.variable} ${swanky.variable} ${nunito.variable} ${playfair.variable} ${typewriter.variable} ${pacifico.variable} ${montserrat.variable} ${spaceMono.variable} ${pinyon.variable} ${ballet.variable} h-full antialiased`}>
      <head>
        {/* foldie's own cursors, for the styles in globals.css. */}
        <style dangerouslySetInnerHTML={{ __html: cursorVariables() }} />
        {/* The page is zoomed out on large screens (globals.css): find out whether this browser shrinks viewport units with it. */}
        <script dangerouslySetInnerHTML={{ __html: VIEWPORT_ZOOM_PROBE }} />
      </head>
      <body className="flex min-h-full flex-col">
        <div className="mist" aria-hidden />
        {children}
        <HoverTips />
      </body>
    </html>
  );
}
