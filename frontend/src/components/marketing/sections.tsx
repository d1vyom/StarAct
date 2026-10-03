import Link from "next/link";
import { Building2, PackageSearch, ShoppingBag, Truck, type LucideIcon } from "lucide-react";
import { Button, Card } from "@/components/ui";

interface Persona {
  icon: LucideIcon;
  role: string;
  headline: string;
  body: string;
  cta: { href: string; label: string };
  points: string[];
}

const PERSONAS: Persona[] = [
  {
    icon: ShoppingBag,
    role: "Buyer",
    headline: "Printers, converters and distributors",
    body: "Post a requirement in plain language and review ranked, verified suppliers with the reason behind every match.",
    cta: { href: "/rfq", label: "Post a requirement" },
    points: ["No keyword games", "Reasons shown per match", "You deal directly with the supplier"],
  },
  {
    icon: Building2,
    role: "Supplier",
    headline: "Paper mills and packaging converters",
    body: "Register once, get verified over a phone call, and appear in the matches that actually match your grades and capacity.",
    cta: { href: "/register", label: "Register as a supplier" },
    points: ["Verified before you are listed", "Ranked by fit, not by ad spend", "Your pricing stays yours"],
  },
  {
    icon: Truck,
    role: "Transport partner",
    headline: "Local fleet from e-rickshaws to trucks",
    body: "Register your vehicle and service area. Once verified you become bookable for the deliveries StarAct fulfils.",
    cta: { href: "/register", label: "Register a vehicle" },
    points: ["Distance-based fares", "Bookings visible in your workspace", "Verified partners only"],
  },
];

export function Personas() {
  return (
    <section className="border-b border-stone-200 bg-stone-50 py-14 dark:border-stone-800 dark:bg-stone-900/40">
      <div className="container-page">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-600 dark:text-primary-400">
            Who it is for
          </p>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-white">
            Three sides of one local trade
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
            Buyers, suppliers and transport partners all join the same verified network. Each side
            registers the same way and is verified the same way.
          </p>
        </div>

        <div className="mt-8 grid gap-5 md:grid-cols-3">
          {PERSONAS.map((p) => (
            <Card key={p.role} className="flex flex-col p-6">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-primary-600 text-white dark:bg-primary-500 dark:text-stone-950">
                  <p.icon size={20} aria-hidden />
                </span>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                    {p.role}
                  </p>
                  <p className="text-sm font-medium text-stone-900 dark:text-white">{p.headline}</p>
                </div>
              </div>

              <p className="mt-4 flex-1 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                {p.body}
              </p>

              <ul className="mt-4 space-y-1.5">
                {p.points.map((point) => (
                  <li key={point} className="flex items-start gap-2 text-sm text-stone-600 dark:text-stone-300">
                    <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-primary-500" aria-hidden />
                    {point}
                  </li>
                ))}
              </ul>

              <Link href={p.cta.href} className="mt-5">
                <Button variant="outline" size="sm" className="w-full">
                  {p.cta.label}
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}

export function CategoryBand() {
  const categories = [
    "Kraft Paper",
    "Corrugated Boxes",
    "Duplex Board",
    "Newsprint",
    "Tissue Paper",
    "Copier Paper",
    "Packaging Materials",
    "Paper Mills",
  ];

  return (
    <section className="border-b border-stone-200 bg-white py-12 dark:border-stone-800 dark:bg-stone-950">
      <div className="container-page">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold tracking-tight text-stone-900 dark:text-white">
              <PackageSearch size={20} className="text-primary-600 dark:text-primary-400" aria-hidden />
              Coverage across the paper &amp; packaging trade
            </h2>
            <p className="mt-1.5 text-sm text-stone-600 dark:text-stone-300">
              One city, one industry, done deeply. Suppliers are categorised so matches stay relevant.
            </p>
          </div>
          <Link href="/directory">
            <Button variant="ghost" size="sm">
              View directory
            </Button>
          </Link>
        </div>

        <ul className="mt-6 flex flex-wrap gap-2">
          {categories.map((c) => (
            <li
              key={c}
              className="rounded-full border border-stone-200 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
            >
              {c}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export function FleetBand() {
  const vehicles = [
    { key: "e_rickshaw", label: "E-rickshaw" },
    { key: "auto", label: "Auto" },
    { key: "cab", label: "Cab" },
    { key: "chota_hathi", label: "Chota Hathi" },
    { key: "tempo", label: "Tempo" },
    { key: "mini_truck", label: "Mini Truck" },
    { key: "truck", label: "Truck" },
  ];

  return (
    <section className="bg-stone-50 py-14 dark:bg-stone-900/40">
      <div className="container-page">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-primary-600 dark:text-primary-400">
              Logistics
            </p>
            <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl dark:text-white">
              Local fleet, fair fares
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-stone-600 dark:text-stone-300">
              Every confirmed order can be moved by transport that already works these roads. Fares
              are distance-based per vehicle type, and only verified partners are bookable. The
              platform fee is a percentage of the transport fare only — your goods value is never
              touched.
            </p>
            <Link href="/transport" className="mt-6 inline-block">
              <Button variant="outline">Transport partner workspace</Button>
            </Link>
          </div>

          <Card className="p-6">
            <div className="flex items-center gap-2">
              <Truck size={18} className="text-primary-600 dark:text-primary-400" aria-hidden />
              <p className="font-semibold text-stone-900 dark:text-white">Vehicle types on StarAct</p>
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {vehicles.map((v) => (
                <li
                  key={v.key}
                  className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2.5 text-sm font-medium text-stone-700 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
                >
                  {v.label}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-xs text-stone-500 dark:text-stone-400">
              Base fares are set per vehicle type and applied to the distance you enter at booking.
            </p>
          </Card>
        </div>
      </div>
    </section>
  );
}
