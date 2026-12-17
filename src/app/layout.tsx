import type { Metadata } from "next";
import "./globals.css";
import { Geist } from "next/font/google";
import { cn } from "@/shared/lib/utils";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "foot-noted",
  description: "Fragen an eigene PDFs, beantwortet mit belegten Zitaten.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de" className={cn("font-sans", geist.variable)}>
      <body>{children}</body>
    </html>
  );
}
