import { format } from "date-fns";

export function formatDate(timestamp: number): string {
  return format(new Date(timestamp), "dd MMM yyyy");
}

export function formatDateTime(timestamp: number): string {
  return format(new Date(timestamp), "dd MMM yyyy, HH:mm");
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

// Axis ticks: ₹0 / ₹500 / ₹1.5K / ₹12K / ₹1.2L (Indian lakh above 1,00,000).
export function formatCompactCurrency(amount: number): string {
  const abs = Math.abs(amount);
  const trim = (n: number) => String(Math.round(n * 10) / 10);
  if (abs >= 100000) return `₹${trim(amount / 100000)}L`;
  if (abs >= 1000) return `₹${trim(amount / 1000)}K`;
  return `₹${Math.round(amount)}`;
}

export function formatPhone(phone: string): string {
  const cleaned = phone.replace(/\D/g, "");
  if (cleaned.length === 10) return `+91 ${cleaned.slice(0, 5)} ${cleaned.slice(5)}`;
  return phone;
}

export function generateOrderNo(): string {
  const year = new Date().getFullYear();
  const random = Math.floor(1000 + Math.random() * 9000);
  return `ORD-${year}-${random}`;
}