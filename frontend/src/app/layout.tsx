import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ReactNode } from "react";
import AnimatedPage from "@/components/AnimatedPage";
import Providers from "./providers";
// Fonts
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AI Doctor",
  // Shown by search engines and link previews, so it names both languages.
  description: "Symptom checker in English and Arabic: what to do now and when to see a doctor. | فحص الأعراض بالعربية والإنجليزية: ماذا تفعل الآن ومتى تزور الطبيب.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <Providers>
          <AnimatedPage>{children}</AnimatedPage>
        </Providers>
      </body>
    </html>
  );
}
