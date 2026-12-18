import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import { applyThemeInitScript } from "@/shared/theme/theme";
import { ThemeSync } from "@/shared/theme/theme-sync";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  weight: "600",
  variable: "--font-space-grotesk",
});

export const metadata: Metadata = {
  title: { default: "foot-noted", template: "%s | foot-noted" },
  description: "Fragen an eigene PDFs, beantwortet mit belegten Zitaten.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // The theme class is set by the inline script before React hydrates.
    <html
      lang="de"
      className={`${inter.variable} ${spaceGrotesk.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: applyThemeInitScript }} />
      </head>
      <body>
        <ThemeSync />
        {children}
      </body>
    </html>
  );
}
