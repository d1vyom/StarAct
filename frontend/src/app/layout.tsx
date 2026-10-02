import type { Metadata } from "next";
import Link from "next/link";
import { Boxes } from "lucide-react";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = {
  title: "StarAct — Paper & Packaging Trade, Meerut",
  description:
    "Hyperlocal B2B marketplace and fulfillment for Meerut's paper and packaging industry. Post a requirement, get matched suppliers, book local transport.",
};

const NAV = [
  { href: "/directory", label: "Directory" },
  { href: "/rfq", label: "Post Requirement" },
  { href: "/register", label: "Register" },
  { href: "/supplier", label: "Suppliers" },
  { href: "/admin", label: "Admin" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/90 backdrop-blur dark:border-stone-800 dark:bg-stone-950/90">
            <div className="container-page flex h-16 items-center justify-between">
              <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white dark:bg-primary-500 dark:text-stone-950">
                  <Boxes size={18} />
                </span>
                <span className="text-lg text-stone-900 dark:text-white">
                  Star<span className="text-primary-600 dark:text-primary-400">Act</span>
                </span>
                <span className="ml-2 hidden rounded-full bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-600 md:inline dark:bg-stone-800 dark:text-stone-400">
                  Paper &amp; Packaging · Meerut
                </span>
              </Link>
              <nav className="flex items-center gap-1 text-sm">
                {NAV.map((n) => (
                  <Link
                    key={n.href}
                    href={n.href}
                    className="rounded-lg px-3 py-2 font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-white"
                  >
                    {n.label}
                  </Link>
                ))}
                <ThemeToggle />
              </nav>
            </div>
          </header>
          <main className="min-h-[calc(100vh-8.5rem)]">{children}</main>
          <footer className="border-t border-stone-200 bg-white py-6 dark:border-stone-800 dark:bg-stone-950">
            <div className="container-page flex flex-col items-center justify-between gap-2 text-center text-xs text-stone-500 sm:flex-row sm:text-left dark:text-stone-400">
              <p>
                <span className="font-semibold text-stone-700 dark:text-stone-200">StarAct</span> ·
                Hyperlocal B2B fulfillment for Meerut&apos;s paper &amp; packaging trade.
              </p>
              <p>Commission applies to transport only — your trade pricing stays yours.</p>
            </div>
          </footer>
        </ThemeProvider>
      </body>
    </html>
  );
}
