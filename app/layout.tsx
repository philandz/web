import type { Metadata } from "next";
import { cookies } from "next/headers";
import {
  Baloo_2,
  Be_Vietnam_Pro,
  Bricolage_Grotesque,
  Inter,
  JetBrains_Mono,
  Lexend,
  Literata,
  Nunito,
  Patrick_Hand,
  Playfair_Display,
  Plus_Jakarta_Sans,
  Quicksand,
  Source_Serif_4,
  Space_Grotesk
} from "next/font/google";

import { AppProviders } from "@/providers/app-providers";

import "./globals.css";
import "../styles/themes.css";

const bodyFont = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-body"
});

// Font of the youthful themes (ADR-0005): designed for Vietnamese diacritics.
const vietnamFont = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-vietnam"
});

const headingFont = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-heading"
});

// Fonts of the ADR-0006 themes. Not preloaded: the browser fetches a file only when a theme uses it.
const sourceSerif = Source_Serif_4({ subsets: ["latin", "vietnamese"], weight: ["500", "600"], variable: "--ff-source-serif", preload: false });
const inter = Inter({ subsets: ["latin", "vietnamese"], variable: "--ff-inter", preload: false });
const jetbrains = JetBrains_Mono({ subsets: ["latin", "vietnamese"], weight: ["500"], variable: "--ff-jetbrains", preload: false });
const lexend = Lexend({ subsets: ["latin", "vietnamese"], variable: "--ff-lexend", preload: false });
const quicksand = Quicksand({ subsets: ["latin", "vietnamese"], weight: ["600", "700"], variable: "--ff-quicksand", preload: false });
const nunito = Nunito({ subsets: ["latin", "vietnamese"], weight: ["400", "600", "700"], variable: "--ff-nunito", preload: false });
const bricolage = Bricolage_Grotesque({ subsets: ["latin", "vietnamese"], variable: "--ff-bricolage", preload: false });
const patrickHand = Patrick_Hand({ subsets: ["latin", "vietnamese"], weight: "400", variable: "--ff-patrick-hand", preload: false });
const baloo = Baloo_2({ subsets: ["latin", "vietnamese"], weight: ["600", "700"], variable: "--ff-baloo", preload: false });
const literata = Literata({ subsets: ["latin", "vietnamese"], weight: ["500", "600"], variable: "--ff-literata", preload: false });
const playfair = Playfair_Display({ subsets: ["latin", "vietnamese"], weight: ["600", "700"], variable: "--ff-playfair", preload: false });
const themeFonts = [sourceSerif, inter, jetbrains, lexend, quicksand, nunito, bricolage, patrickHand, baloo, literata, playfair].map((f) => f.variable).join(" ");

export const metadata: Metadata = {
  title: "Philandz",
  description: "Personal finance web app for Philandz",
  icons: {
    icon: "/philand.png",
    shortcut: "/philand.png",
    apple: "/philand.png"
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const localeCookie = cookies().get("NEXT_LOCALE")?.value;
  const htmlLang = localeCookie === "vi" ? "vi" : "en";

  return (
    <html lang={htmlLang} className={themeFonts} suppressHydrationWarning>
      <body className={`${bodyFont.variable} ${headingFont.variable} ${vietnamFont.variable}`}>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
