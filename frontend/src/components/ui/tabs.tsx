"use client";

import { cn } from "@/lib/utils";
import type { ComponentType } from "react";

export interface TabItem<T extends string> {
  id: T;
  label: string;
  icon?: ComponentType<{ size?: number | string; className?: string }>;
  count?: number;
}

/** Segmented control. Full-width on phones, auto-width from `sm` up. */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
  className,
  ariaLabel,
}: {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        "flex gap-1 rounded-xl border border-stone-200 bg-stone-100/70 p-1",
        "dark:border-stone-800 dark:bg-stone-900",
        // Keep every tab tappable on a phone instead of letting them squeeze shut.
        "overflow-x-auto",
        className
      )}
    >
      {items.map((item) => {
        const active = item.id === value;
        const Icon = item.icon;
        return (
          <button
            key={item.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(item.id)}
            className={cn(
              "flex min-w-[5.5rem] flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500",
              active
                ? "bg-white text-primary-800 shadow-sm dark:bg-stone-800 dark:text-primary-200"
                : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
            )}
          >
            {Icon && <Icon size={16} aria-hidden />}
            <span className="truncate">{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-xs tabular-nums",
                  active
                    ? "bg-primary-100 text-primary-800 dark:bg-primary-900/60 dark:text-primary-200"
                    : "bg-stone-200 text-stone-600 dark:bg-stone-800 dark:text-stone-400"
                )}
              >
                {item.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
