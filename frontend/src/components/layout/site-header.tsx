"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, ClipboardList, Menu, Truck, UserPlus, X } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui";
import { ThemeToggle } from "./theme-toggle";

/** Public navigation. `/admin` is deliberately absent — it is reachable from the footer. */
export const NAV_LINKS = [
  { href: "/directory", label: "Directory" },
  { href: "/rfq", label: "Post Requirement" },
  { href: "/supplier", label: "Supplier Workspace" },
  { href: "/transport", label: "Transport Workspace" },
];

export function Wordmark() {
  return (
    <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="StarAct home">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white dark:bg-primary-500 dark:text-stone-950">
        <Boxes size={18} aria-hidden />
      </span>
      <span className="text-lg font-semibold tracking-tight text-stone-900 dark:text-white">
        Star<span className="text-primary-600 dark:text-primary-400">Act</span>
      </span>
    </Link>
  );
}

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  // Close the drawer on navigation and on Escape.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/90 backdrop-blur-md dark:border-stone-800 dark:bg-stone-950/90">
      <div className="container-page flex h-16 items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-3">
          <Wordmark />
          <span className="hidden rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-600 lg:inline dark:bg-stone-800 dark:text-stone-400">
            Paper &amp; Packaging · Meerut
          </span>
        </div>

        {/* Desktop navigation */}
        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive(pathname, link.href)
                  ? "bg-primary-50 text-primary-800 dark:bg-primary-900/40 dark:text-primary-200"
                  : "text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-white"
              )}
            >
              {link.label}
            </Link>
          ))}
          <Link href="/register" className="ml-1">
            <Button size="sm">
              <UserPlus size={15} aria-hidden /> Register
            </Button>
          </Link>
          <ThemeToggle />
        </nav>

        {/* Mobile controls */}
        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            {open ? <X size={20} aria-hidden /> : <Menu size={20} aria-hidden />}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <>
          {/* The backdrop sits above page content but BELOW the drawer, otherwise it
              would swallow taps meant for the drawer links. */}
          <button
            type="button"
            aria-hidden
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 top-16 z-30 bg-stone-900/20 backdrop-blur-[1px] md:hidden"
          />
          <nav
            id="mobile-nav"
            aria-label="Mobile"
            className="animate-rise relative z-40 border-b border-stone-200 bg-white shadow-lg md:hidden dark:border-stone-800 dark:bg-stone-950"
          >
            <div className="container-page flex flex-col gap-1 py-3">
              {NAV_LINKS.map((link) => {
                const Icon = link.href === "/transport" ? Truck : ClipboardList;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors",
                      isActive(pathname, link.href)
                        ? "bg-primary-50 text-primary-800 dark:bg-primary-900/40 dark:text-primary-200"
                        : "text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
                    )}
                  >
                    <Icon size={17} aria-hidden className="text-stone-400" />
                    {link.label}
                  </Link>
                );
              })}
              <Link href="/register" className="mt-1">
                <Button className="w-full">
                  <UserPlus size={16} aria-hidden /> Register your business
                </Button>
              </Link>
            </div>
          </nav>
        </>
      )}
    </header>
  );
}
