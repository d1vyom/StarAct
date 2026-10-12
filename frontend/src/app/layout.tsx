import type { Metadata } from "next";
import { Inter } from "next/font/google";
import localFont from 'next/font/local';
import "./globals.css";
import { SiteFooter, SiteHeader } from "@/components/layout";

const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});
const wordmark = localFont({ src: './fonts/Michroma-Regular.ttf', variable: '--font-wordmark', display: 'swap' });

export const metadata: Metadata = {
  title: {
    default: "StarAct — Meerut’s Local Business Network",
    template: "%s · StarAct",
  },
  description:
    "Discover verified Meerut businesses, post supply and demand, agree orders and connect with local transporters.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${wordmark.variable}`}>
      <body className="flex min-h-screen flex-col font-sans">
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary-600 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-ink"
          >
            Skip to content
          </a>
          <SiteHeader />
          <main id="main" className="flex-1">
            {children}
          </main>
          <SiteFooter />
      </body>
    </html>
  );
}
