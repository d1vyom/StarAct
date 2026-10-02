"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Building2, Search } from "lucide-react";
import { api, CATEGORY_LABELS, type Business } from "@/lib/api";
import { Button, Card, Input, VerificationBadge } from "@/components/ui";

export default function DirectoryPage() {
  const [items, setItems] = useState<Business[]>([]);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .listBusinesses("buyer")
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  const filtered = items.filter(
    (b) =>
      !q ||
      `${b.name} ${b.description} ${b.category}`.toLowerCase().includes(q.toLowerCase())
  );

  return (
    <div className="container-page py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight text-stone-900 dark:text-white">
            <Building2 className="text-primary-600 dark:text-primary-400" size={24} />
            Verified supplier directory
          </h1>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
            Only phone-verified Meerut paper &amp; packaging businesses are listed here.
          </p>
        </div>
        <Link href="/register">
          <Button variant="outline" size="sm">
            List your business
          </Button>
        </Link>
      </div>

      <div className="relative mt-6 max-w-md">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
        <Input className="pl-9" placeholder="Search kraft, cartons, tissue…" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>

      {loading ? (
        <p className="mt-8 text-sm text-stone-500">Loading verified suppliers…</p>
      ) : filtered.length === 0 ? (
        <Card className="mt-6 p-10 text-center text-sm text-stone-500 dark:text-stone-400">
          No verified suppliers yet. Be the first to{" "}
          <Link href="/register" className="font-medium text-primary-600 underline">
            register
          </Link>
          .
        </Card>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {filtered.map((b) => (
            <Card key={b.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-stone-900 dark:text-white">{b.name}</p>
                  <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                    {CATEGORY_LABELS[b.category] ?? b.category} · {b.address || "Meerut"}
                  </p>
                </div>
                <VerificationBadge state={b.verification_state} />
              </div>
              {b.description && (
                <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">{b.description}</p>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
