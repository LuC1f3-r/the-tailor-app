import { format } from "date-fns";
import type { Customer, Gender } from "@/types";

export const GENDER_LABEL: Record<Gender, string> = { male: "Male", female: "Female", other: "Other" };

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
}

// One line: "123 MG Road, Bangalore, Karnataka 560001". Empty when nothing is filled in.
export function formatAddress(c: Pick<Customer, "address" | "city" | "state" | "postal_code">): string {
  const region = [c.state, c.postal_code].filter(Boolean).join(" ");
  return [c.address, c.city, region].filter(Boolean).join(", ");
}

// Birthdays are stored at local noon so the day never shifts across time zones.
export function dobToInput(dob: number | null): string {
  return dob ? format(new Date(dob), "yyyy-MM-dd") : "";
}

export function dobFromInput(value: string): number | null {
  return value ? new Date(`${value}T12:00:00`).getTime() : null;
}

export function formatBirthday(dob: number): string {
  return format(new Date(dob), "d MMMM yyyy");
}
