"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BadgeCheck, Building2, MapPin, Phone, Search, Store } from "lucide-react";
import { api, type Business } from "@/lib/api";
import { categoryLabel } from "@/lib/utils";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorNote,
  Input,
  LoadingBlock,
  PageHeading,
  Select,
  VerificationBadge,
} from "@/components/ui";

export default function DirectoryPage() {
  const [items, setItems] = useState<Business[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .listBusinesses()
      .then(setItems)
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load the directory."))
      .finally(() => setLoading(false));
  }, []);

  const categories = useMemo(
    () => ["all", ...Array.from(new Set(items.map((b) => b.category))).sort()],
    [items]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((b) => {
      if (category !== "all" && b.category !== category) return false;
      if (!q) return true;
      return `${b.name} ${b.description} ${b.category} ${b.address}`.toLowerCase().includes(q);
    });
  }, [items, query, category]);

  return (
    <div className="container-page py-10 sm:py-14">
      <PageHeading
        eyebrow="Verified network"
        title="Supplier directory"
        description="Only phone-verified Meerut paper and packaging businesses appear here. Unverified listings never reach buyers."
        actions={
          <Link href="/register">
            <Button variant="outline" size="sm">
              List your business
            </Button>
          </Link>
        }
      />

      {items.length > 0 && (
        <div className="mt-8 grid gap-3 sm:grid-cols-[1fr_auto]">
          <div className="relative">
            <Search
              size={16}
              aria-hidden
              className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400"
            />
            <Input
              className="pl-9"
              placeholder="Search kraft, cartons, tissue, a business name…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search the directory"
            />
          </div>
          <Select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="sm:w-56"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c === "all" ? "All categories" : categoryLabel(c)}
              </option>
            ))}
          </Select>
        </div>
      )}

      <div className="mt-6">
        <ErrorNote>{error}</ErrorNote>

        {loading ? (
          <LoadingBlock label="Loading verified suppliers…" />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Store}
            title="No verified suppliers yet"
            description="The network starts empty by design — listings only appear after our team verifies them by phone. If you run a paper or packaging business in Meerut, register and we will call you."
            action={
              <div className="flex flex-col gap-2 sm:flex-row">
                <Link href="/register">
                  <Button>Register your business</Button>
                </Link>
                <Link href="/rfq">
                  <Button variant="outline">Post a requirement</Button>
                </Link>
              </div>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={Search}
            title="No matches for that search"
            description="Try a different term, or clear the category filter."
            action={
              <Button
                variant="outline"
                onClick={() => {
                  setQuery("");
                  setCategory("all");
                }}
              >
                Clear filters
              </Button>
            }
          />
        ) : (
          <>
            <p className="mb-4 text-sm text-stone-500 dark:text-stone-400">
              Showing {filtered.length} of {items.length} verified{" "}
              {filtered.length === 1 ? "business" : "businesses"}
            </p>
            <ul role="list" aria-label="Verified suppliers" className="grid gap-4 sm:grid-cols-2">
              {filtered.map((b) => (
                <li key={b.id} className="flex">
                  <Card className="flex w-full flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary-50 text-primary-700 dark:bg-primary-900/50 dark:text-primary-300">
                          <Building2 size={17} aria-hidden />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-stone-900 dark:text-white">
                            {b.name}
                          </p>
                          <p className="mt-0.5 text-xs text-stone-500 dark:text-stone-400">
                            {categoryLabel(b.category)}
                          </p>
                        </div>
                      </div>
                      <VerificationBadge state={b.verification_state} />
                    </div>

                    {b.description && (
                      <p className="mt-3 line-clamp-3 flex-1 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
                        {b.description}
                      </p>
                    )}

                    <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-stone-100 pt-3 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
                      {b.address && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={12} aria-hidden /> {b.address}
                        </span>
                      )}
                      {b.phone && (
                        <a
                          href={`tel:${b.phone.replace(/\s/g, "")}`}
                          className="inline-flex items-center gap-1 underline-offset-2 hover:text-primary-700 hover:underline dark:hover:text-primary-400"
                        >
                          <Phone size={12} aria-hidden /> {b.phone}
                        </a>
                      )}
                      {b.gst_number && (
                        <Badge tone="success">
                          <BadgeCheck size={11} aria-hidden /> GST registered
                        </Badge>
                      )}
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
