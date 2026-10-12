import { cn } from "@/lib/utils";
import type { HTMLAttributes } from "react";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-stone-700 bg-surface shadow-card",
        className
      )}
      {...props}
    />
  );
}

/** Page-level heading block used at the top of every route. */
export function PageHeading({
  eyebrow,
  title,
  description,
  actions,
  className,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-4", className)}>
      <div className="min-w-0">
        {eyebrow && (
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-400 ">
            {eyebrow}
          </p>
        )}
        <h1 className="mt-2 break-words text-3xl font-semibold leading-tight tracking-[-.035em] text-white sm:text-[40px]">
          {title}
        </h1>
        {description && (
          <p className="mt-3 max-w-2xl break-words text-base leading-7 text-stone-300">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}
