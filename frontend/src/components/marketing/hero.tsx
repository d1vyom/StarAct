import Link from "next/link";
import { ArrowRight, PackageSearch, ShieldCheck, Truck, UserPlus } from "lucide-react";
import { Button } from "@/components/ui";

const STEPS = [
  {
    icon: PackageSearch,
    title: "Post the requirement",
    body: "Describe what you need the way you'd say it on a call — grade, quantity, schedule. No catalogue codes, no keyword guessing.",
  },
  {
    icon: ShieldCheck,
    title: "Review matched suppliers",
    body: "Verified Meerut suppliers are ranked by fit, and every match shows the reason it was picked.",
  },
  {
    icon: Truck,
    title: "Fulfil with local transport",
    body: "Confirm the order, then book an e-rickshaw, auto, chota hathi, tempo, mini-truck or truck. One transparent fare, one accountable booking.",
  },
];

export function Hero() {
  return (
    <section className="relative overflow-hidden border-b border-stone-200 bg-white dark:border-stone-800 dark:bg-stone-950">
      <div className="hero-grid absolute inset-0" aria-hidden />
      {/* soft teal glow, behind the grid */}
      <div
        className="pointer-events-none absolute -top-40 left-1/2 h-80 w-[36rem] -translate-x-1/2 rounded-full bg-primary-100/50 blur-3xl dark:bg-primary-900/25"
        aria-hidden
      />

      <div className="container-page relative py-14 sm:py-20 lg:py-24">
        <div className="max-w-3xl">
          <span className="animate-rise inline-flex items-center gap-1.5 rounded-full border border-primary-200 bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700 dark:border-primary-800/70 dark:bg-primary-900/40 dark:text-primary-300">
            <ShieldCheck size={12} aria-hidden />
            Verified local network · Meerut · Paper &amp; Packaging
          </span>

          <h1 className="animate-rise animate-rise-1 mt-5 text-4xl font-bold leading-[1.1] tracking-tight text-stone-900 sm:text-5xl lg:text-[3.25rem] dark:text-white">
            Source packaging stock locally.{" "}
            <span className="text-primary-600 dark:text-primary-400">Deliver it the same day.</span>
          </h1>

          <p className="animate-rise animate-rise-2 mt-5 max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg dark:text-stone-300">
            StarAct connects buyers with verified paper &amp; packaging suppliers in Meerut, then
            books trusted local transport to complete the order. Discovery to delivery, on one
            platform.
          </p>

          <div className="animate-rise animate-rise-3 mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            <Link href="/rfq" className="sm:w-auto">
              <Button size="lg" className="w-full sm:w-auto">
                Post a requirement <ArrowRight size={18} aria-hidden />
              </Button>
            </Link>
            <Link href="/register" className="sm:w-auto">
              <Button size="lg" variant="outline" className="w-full sm:w-auto">
                <UserPlus size={17} aria-hidden /> Register your business
              </Button>
            </Link>
            <Link href="/directory" className="sm:w-auto">
              <Button size="lg" variant="ghost" className="w-full sm:w-auto">
                Browse directory
              </Button>
            </Link>
          </div>

          <p className="animate-rise animate-rise-3 mt-6 flex items-center gap-2 text-sm text-stone-600 dark:text-stone-400">
            <ShieldCheck size={15} className="shrink-0 text-primary-600 dark:text-primary-400" aria-hidden />
            Commission applies to the <strong className="font-semibold text-stone-900 dark:text-stone-100">transport fee only</strong> — never to your trade value.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:mt-16 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <div
              key={step.title}
              className={`animate-rise rounded-xl border border-stone-200 bg-white/80 p-6 backdrop-blur dark:border-stone-800 dark:bg-stone-900/70 ${
                i === 0 ? "animate-rise-1" : i === 1 ? "animate-rise-2" : "animate-rise-3"
              }`}
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary-50 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300">
                <step.icon size={20} aria-hidden />
              </span>
              <h3 className="mt-4 font-semibold text-stone-900 dark:text-white">{step.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                {step.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
