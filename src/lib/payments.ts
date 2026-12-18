import type { BadgeProps } from "@/components/ui/badge";
import type { PaymentMethod } from "@/types";

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  cash: "Cash",
  upi: "UPI",
  card: "Card",
  bank: "Bank transfer",
};

export const PAYMENT_METHOD_BADGE: Record<PaymentMethod, NonNullable<BadgeProps["variant"]>> = {
  cash: "secondary",
  upi: "info",
  card: "outline",
  bank: "outline",
};

// Placeholder for the optional reference field; cash has none.
export const PAYMENT_REFERENCE_HINT: Record<PaymentMethod, string | null> = {
  cash: null,
  upi: "UPI transaction ID",
  card: "Card slip / last 4 digits",
  bank: "UTR / reference no.",
};
