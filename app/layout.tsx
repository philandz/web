import type { Metadata } from "next";
import { cookies } from "next/headers";

import { AppProviders } from "@/providers/app-providers";

import "./globals.css";
import "../styles/themes.css";
import "./theme-fonts";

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
    <html lang={htmlLang} suppressHydrationWarning>
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
