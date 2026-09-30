import type { Metadata } from "next";
import Link from "next/link";
import { Boxes, LayoutDashboard } from "lucide-react";
import "./globals.css";

export const metadata: Metadata = {
  title: "StarAct — Paper & Packaging Trade, Meerut",
  description:
    "Hyperlocal B2B marketplace and fulfillment for Meerut's paper & packaging industry. Post a requirement, get AI-matched suppliers, book transport.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="border-b border-slate-200 bg-white">
          <div className="container-page flex h-16 items-center justify-between">
            <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white">
                <Boxes size={18} />
              </span>
              <span className="text-lg">
                Star<span className="text-primary-600">Act</span>
              </span>
              <span className="ml-2 hidden rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 sm:inline">
                Paper &amp; Packaging · Meerut
              </span>
            </Link>
            <nav className="flex items-center gap-1 text-sm">
              <Link href="/rfq" className="rounded-lg px-3 py-2 font-medium text-slate-700 hover:bg-slate-100">
                Post Requirement
              </Link>
              <Link href="/admin" className="flex items-center gap-1.5 rounded-lg px-3 py-2 font-medium text-slate-700 hover:bg-slate-100">
                <LayoutDashboard size={16} />
                Admin
              </Link>
            </nav>
          </div>
        </header>
        <main className="min-h-[calc(100vh-4rem)]">{children}</main>
        <footer className="border-t border-slate-200 bg-white py-6">
          <div className="container-page text-center text-xs text-slate-500">
            StarAct · Hyperlocal B2B fulfillment for Meerut&apos;s paper &amp; packaging trade · Phase 0 demo
          </div>
        </footer>
      </body>
    </html>
  );
}
