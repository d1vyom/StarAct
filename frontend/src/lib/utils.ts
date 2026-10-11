/** Tailwind class helper. Single source of truth so components stay consistent. */
import { clsx, type ClassValue } from "clsx";

export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs);
}

/** Human label for a category key, falling back to a title-cased key. */
const CATEGORY_LABELS: Record<string, string> = {
  kraft_paper: "Kraft Paper",
  corrugated_boxes: "Corrugated Boxes",
  duplex_board: "Duplex Board",
  newsprint: "Newsprint",
  tissue_paper: "Tissue Paper",
  copier_paper: "Copier Paper",
  packaging_materials: "Packaging Materials",
  paper_mill: "Paper Mill",
  construction: "Construction",
  industrial_supplies: "Industrial Supplies",
  food_wholesale: "Food Wholesale",
  textiles: "Textiles",
  electronics: "Electronics",
  agriculture: "Agriculture",
  printing: "Printing",
  business_services: "Business Services",
  general: "Other",
};

const VEHICLE_LABELS: Record<string, string> = {
  e_rickshaw: "E-rickshaw",
  auto: "Auto",
  cab: "Cab",
  chota_hathi: "Chota Hathi",
  tempo: "Tempo",
  mini_truck: "Mini Truck",
  truck: "Truck",
};

export const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABELS).filter(
  ([key]) => key !== "general"
);

export const VEHICLE_OPTIONS = Object.entries(VEHICLE_LABELS);

export function categoryLabel(key: string): string {
  if (Object.hasOwn(CATEGORY_LABELS, key)) return CATEGORY_LABELS[key];
  return key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function vehicleLabel(key: string): string {
  return Object.hasOwn(VEHICLE_LABELS, key) ? VEHICLE_LABELS[key] : categoryLabel(key);
}

/** ₹ with Indian digit grouping. */
export function formatINR(n: number): string {
  return `₹${(n ?? 0).toLocaleString("en-IN", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

/** "contacted" → "Contacted", "in_transit" → "In transit". */
export function humanize(value: string): string {
  if (!value) return "";
  const spaced = value.replace(/_/g, " ");
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Tailwind tone for an order/booking lifecycle status badge. */
export function statusTone(
  status: string
): "primary" | "info" | "success" | "danger" | "neutral" {
  switch (status) {
    case "confirmed":
      return "primary";
    case "accepted":
      return "info";
    case "in_transit":
      return "info";
    case "delivered":
      return "success";
    case "declined":
    case "cancelled":
      return "danger";
    default:
      return "neutral";
  }
}
