"use client";

import { cn } from "@/lib/utils";
import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "outline" | "ghost" | "danger" | "subtle";
type Size = "sm" | "md" | "lg";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-primary-600 text-ink shadow-sm hover:bg-primary-700 active:bg-primary-800 ",
  outline:
    "border border-stone-600 bg-surface text-stone-200 hover:border-stone-400 hover:bg-canvas ",
  ghost:
    "text-stone-300 hover:bg-stone-800 hover:text-white ",
  subtle:
    "bg-stone-800 text-stone-200 hover:bg-stone-700 ",
  danger:
    "border border-red-900/60 bg-red-950/40 text-red-300 hover:bg-red-950/60 ",
};

const SIZES: Record<Size, string> = {
  sm: "h-11 gap-1.5 px-3 text-sm",
  md: "min-h-12 gap-2 px-4 py-2.5 text-sm",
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
        "inline-flex items-center justify-center rounded-xl font-medium transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 focus-visible:ring-offset-canvas",
        "disabled:pointer-events-none disabled:opacity-50 active:scale-[0.99]",
        VARIANTS[variant],
        SIZES[size],
        className
      )}
      {...props}
    />
  );
}
