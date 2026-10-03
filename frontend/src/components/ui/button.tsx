"use client";

import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "outline" | "ghost" | "danger" | "subtle";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-primary-600 text-white shadow-sm hover:bg-primary-700 active:bg-primary-800 " +
    "dark:bg-primary-500 dark:text-stone-950 dark:hover:bg-primary-400 dark:active:bg-primary-300",
  outline:
    "border border-stone-300 bg-white text-stone-700 hover:border-stone-400 hover:bg-stone-50 " +
    "dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:border-stone-600 dark:hover:bg-stone-800",
  ghost:
    "text-stone-600 hover:bg-stone-100 hover:text-stone-900 " +
    "dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-stone-100",
  subtle:
    "bg-stone-100 text-stone-700 hover:bg-stone-200 " +
    "dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700",
  danger:
    "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 " +
    "dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300 dark:hover:bg-red-950/70",
};

const SIZES: Record<Size, string> = {
  sm: "h-9 gap-1.5 px-3 text-sm",
  md: "h-10 gap-2 px-4 text-sm",
  lg: "h-12 gap-2 px-6 text-base",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export function Button({
  className,
  variant = "primary",
  size = "md",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center rounded-lg font-medium transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 focus-visible:ring-offset-white",
        "disabled:pointer-events-none disabled:opacity-50 active:scale-[0.99]",
        "dark:focus-visible:ring-offset-stone-950",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    />
  );
}
