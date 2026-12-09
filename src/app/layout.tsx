import type { Metadata } from "next";
import { Sunshiney, Swanky_and_Moo_Moo } from "next/font/google";
import "./globals.css";

const sunshiney = Sunshiney({ weight: "400", subsets: ["latin"], variable: "--font-sunshiney" });
const swanky = Swanky_and_Moo_Moo({ weight: "400", subsets: ["latin"], variable: "--font-swanky" });

export const metadata: Metadata = {
  title: { default: "foldie · print, fold, gift", template: "%s · foldie" },
  description:
    "Design printable folding templates: pick a cube, box or little house, decorate every face, print it true to scale, then cut, fold and glue.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sunshiney.variable} ${swanky.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <div className="mist" aria-hidden />
        {children}
      </body>
    </html>
  );
}
