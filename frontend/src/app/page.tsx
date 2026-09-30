"use client";

import Link from "next/link";
import { BadgeCheck, Building2, MapPin, PackageSearch, Truck } from "lucide-react";
import { Button, Card } from "@/components/ui";

const STEPS = [
  {
    icon: PackageSearch,
    title: "1. Describe your need",
    body: "Post a plain-language requirement — no forms with 20 fields, no keyword guessing. \u201c500kg kraft rolls, weekly\u201d is enough.",
  },
  {
    icon: BadgeCheck,
    title: "2. Get AI-matched suppliers",
    body: "Our matching engine ranks verified Meerut suppliers by semantic fit and explains why each one matches.",
  },
  {
    icon: Truck,
    title: "3. Book transport in one tap",
    body: "Deal agreed? StarAct books a local tempo or mini-truck and moves your goods. Commission is on transport only — your pricing stays yours.",
  },
];

export default function LandingPage() {
  return (
    <div>
      {/* Hero */}
      <section className="border-b border-slate-200 bg-white">
        <div className="container-page py-16 sm:py-20">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3 py-1 text-xs font-medium text-primary-700">
              <MapPin size={12} /> Meerut · Paper &amp; Packaging vertical
            </span>
            <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              The trade platform that <span className="text-primary-600">delivers</span> the deal,
              not just the lead.
            </h1>
            <p className="mt-4 text-lg text-slate-600">
              StarAct connects Meerut&apos;s paper &amp; packaging buyers with verified local suppliers
              using AI matching — then books local transport to fulfill the order. Discovery to
              delivery, on one platform.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/rfq">
                <Button size="lg">Post a requirement →</Button>
              </Link>
              <Link href="/admin">
                <Button size="lg" variant="outline">
                  Admin dashboard
                </Button>
              </Link>
              <Link href="/supplier">
                <Button size="lg" variant="ghost">
                  I&apos;m a supplier — claim my listing
                </Button>
              </Link>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              Phase 0 demo · {""}
              40 verified suppliers seeded across kraft, corrugated, duplex, newsprint, tissue, copier &amp; packaging materials
            </p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            {STEPS.map((s) => (
              <Card key={s.title} className="p-6">
                <s.icon className="text-primary-600" size={24} />
                <h3 className="mt-3 font-semibold text-slate-900">{s.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{s.body}</p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* Why different (Brain.md) */}
      <section className="container-page py-14">
        <h2 className="text-2xl font-bold tracking-tight">Why not IndiaMART?</h2>
        <p className="mt-2 max-w-2xl text-slate-600">
          Generic directories sell the introduction and disappear. StarAct is built differently —
          hyperlocal, single-vertical, and part of executing the deal.
        </p>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Card className="p-6">
            <Building2 className="text-primary-600" size={22} />
            <h3 className="mt-3 font-semibold">Hyperlocal &amp; single vertical</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              One city, one industry, done deeply. Every supplier is a real Meerut paper &amp; packaging business.
            </p>
          </Card>
          <Card className="p-6">
            <PackageSearch className="text-primary-600" size={22} />
            <h3 className="mt-3 font-semibold">AI matching, not keyword search</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              Describe the need in plain language; get ranked suppliers with reasons — not a list of ads.
            </p>
          </Card>
          <Card className="p-6">
            <Truck className="text-primary-600" size={22} />
            <h3 className="mt-3 font-semibold">Fulfillment, not just discovery</h3>
            <p className="mt-1.5 text-sm text-slate-600">
              We book the tempo, track the delivery, and take a small commission on transport —
              so we&apos;re only useful if your deal actually happens.
            </p>
          </Card>
        </div>
      </section>
    </div>
  );
}
