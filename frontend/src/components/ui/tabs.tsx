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
        "flex gap-1 rounded-xl border border-stone-700 bg-stone-800/70 p-1",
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
                ? "bg-surface text-primary-300 shadow-sm  "
                : "text-stone-300 hover:text-white  "
            )}
          >
            {Icon && <Icon size={16} aria-hidden />}
            <span className="truncate">{item.label}</span>
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-xs tabular-nums",
                  active
                    ? "bg-primary-900 text-primary-300  "
                    : "bg-stone-700 text-stone-300  "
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
