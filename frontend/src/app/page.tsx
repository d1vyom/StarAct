"use client";

import Link from "next/link";
import { ArrowRight, BadgeCheck, Building2, PackageSearch, ShieldCheck, Truck } from "lucide-react";
import { Button, Card } from "@/components/ui";

const STEPS = [
  {
    icon: PackageSearch,
    title: "Post your requirement",
    body: "Describe the need in plain language — quantity, grade, schedule. No catalog codes, no keyword guessing.",
  },
  {
    icon: BadgeCheck,
    title: "Get matched suppliers",
    body: "Verified Meerut suppliers are ranked by fit, with a clear reason shown for every match.",
  },
  {
    icon: Truck,
    title: "Fulfill with local transport",
    body: "Confirm the order, then book an e-rickshaw, auto, chota hathi, tempo or truck. One transparent fare, one accountable booking.",
  },
];

const CATEGORIES = [
  "Kraft Paper",
  "Corrugated Boxes",
  "Duplex Board",
  "Newsprint",
  "Tissue Paper",
  "Copier Paper",
  "Packaging Materials",
  "Paper Mills",
];

export default function LandingPage() {
  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-950">
        <div className="hero-grid absolute inset-0" aria-hidden />
        <div className="container-page relative py-16 sm:py-24">
          <div className="max-w-3xl">
            <span className="animate-rise inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700 dark:bg-primary-900/40 dark:text-primary-300">
              <ShieldCheck size={12} /> Verified local network · Meerut · Paper &amp; Packaging
            </span>
            <h1 className="animate-rise animate-rise-1 mt-4 text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl dark:text-white">
              Source packaging stock locally.{" "}
              <span className="text-primary-600 dark:text-primary-400">Deliver it the same day.</span>
            </h1>
            <p className="animate-rise animate-rise-2 mt-4 max-w-2xl text-lg text-stone-600 dark:text-stone-300">
              StarAct connects buyers with verified paper &amp; packaging suppliers in Meerut,
              then books trusted local transport — e-rickshaws to mini-trucks — to complete
              the order. Discovery to delivery, on one platform.
            </p>
            <div className="animate-rise animate-rise-3 mt-8 flex flex-wrap gap-3">
              <Link href="/rfq">
                <Button size="lg">
                  Post a requirement <ArrowRight size={18} />
                </Button>
              </Link>
              <Link href="/register">
                <Button size="lg" variant="outline">
                  Register your business
                </Button>
              </Link>
              <Link href="/directory">
                <Button size="lg" variant="ghost">
                  Browse directory
                </Button>
              </Link>
            </div>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            {STEPS.map((s) => (
              <Card key={s.title} className="animate-rise animate-rise-2 p-6">
                <s.icon className="text-primary-600 dark:text-primary-400" size={24} />
                <h3 className="mt-3 font-semibold text-stone-900 dark:text-white">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                  {s.body}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Trust band */}
      <section className="container-page py-14">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-white">
              Built for how Meerut actually trades
            </h2>
            <p className="mt-2 max-w-2xl text-stone-600 dark:text-stone-300">
              One city, one industry, done deeply. Every supplier and transporter on StarAct
              is verified before they appear in matches or bookings.
            </p>
          </div>
          <Link href="/register" className="hidden shrink-0 sm:block">
            <Button variant="outline">Join the network</Button>
          </Link>
        </div>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Card className="p-6">
            <Building2 className="text-primary-600 dark:text-primary-400" size={22} />
            <h3 className="mt-3 font-semibold text-stone-900 dark:text-white">
              Verified businesses only
            </h3>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-300">
              Phone-verified profiles with category, capacity and GST details. Unverified
              listings never appear in buyer results.
            </p>
          </Card>
          <Card className="p-6">
            <PackageSearch className="text-primary-600 dark:text-primary-400" size={22} />
            <h3 className="mt-3 font-semibold text-stone-900 dark:text-white">
              Plain-language matching
            </h3>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-300">
              Describe the need as you&apos;d say it on a call. Matches are ranked and
              explained — not a wall of sponsored listings.
            </p>
          </Card>
          <Card className="p-6">
            <Truck className="text-primary-600 dark:text-primary-400" size={22} />
            <h3 className="mt-3 font-semibold text-stone-900 dark:text-white">
              Local fleet, fair fares
            </h3>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-300">
              E-rickshaws, autos, chota hathis, tempos and trucks. Distance-based fare with
              a transparent platform fee on transport only.
            </p>
          </Card>
        </div>

        <div className="mt-8 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <span
              key={c}
              className="rounded-full border border-stone-200 bg-white px-3 py-1 text-xs font-medium text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
            >
              {c}
            </span>
          ))}
        </div>
      </section>
    </div>
  );
}
