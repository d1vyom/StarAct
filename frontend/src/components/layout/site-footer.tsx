import Link from "next/link";
import { Boxes, ShieldCheck } from "lucide-react";
import { Wordmark } from "./site-header";

const COLUMNS = [
  {
    title: "Buy",
    links: [
      { href: "/rfq", label: "Post a requirement" },
      { href: "/directory", label: "Supplier directory" },
    ],
  },
  {
    title: "Join",
    links: [
      { href: "/register", label: "Register your business" },
      { href: "/supplier", label: "Supplier workspace" },
      { href: "/transport", label: "Transport workspace" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-950">
      <div className="container-page py-10">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <Wordmark />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-stone-600 dark:text-stone-300">
              Hyperlocal B2B marketplace and fulfillment for Meerut&apos;s paper &amp; packaging
              trade. Businesses register, get verified, and trade with local suppliers and
              transport partners.
            </p>
            <p className="mt-4 flex items-start gap-2 text-sm text-stone-600 dark:text-stone-300">
              <ShieldCheck size={16} className="mt-0.5 shrink-0 text-primary-600 dark:text-primary-400" aria-hidden />
              <span>
                StarAct earns commission on the <strong className="font-semibold">transport fee only</strong>.
                Your trade pricing stays between you and your supplier.
              </span>
            </p>
          </div>

          {COLUMNS.map((col) => (
            <div key={col.title}>
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                {col.title}
              </p>
              <ul className="mt-3 space-y-2">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className="text-sm text-stone-600 underline-offset-4 hover:text-primary-700 hover:underline dark:text-stone-400 dark:hover:text-primary-400"
                    >
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-3 border-t border-stone-200 pt-6 text-xs text-stone-500 sm:flex-row dark:border-stone-800 dark:text-stone-400">
          <p>
            <span className="font-semibold text-stone-700 dark:text-stone-300">StarAct</span> · Paper &amp;
            Packaging · Meerut
          </p>
          {/* Team area stays out of the public header. */}
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-stone-700 hover:underline dark:hover:text-stone-300"
          >
            <Boxes size={12} aria-hidden />
            Team
          </Link>
        </div>
      </div>
    </footer>
  );
}
