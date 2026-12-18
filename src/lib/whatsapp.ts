import type { OrderWithDetails } from "@/types";

// wa.me needs the country code. Shop numbers are Indian 10-digit mobiles ("098…" trunk prefix
// allowed); anything longer is assumed to carry its own code.
export function whatsAppNumber(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith("0")) return `91${digits.slice(1)}`;
  return digits;
}

export function whatsAppChatLink(phone: string): string {
  return `https://wa.me/${whatsAppNumber(phone)}`;
}

export function buildWhatsAppLink(phone: string, order: OrderWithDetails): string {
  const cleanPhone = whatsAppNumber(phone);
  const due = order.total_amount - order.amount_paid;

  const lines = [
    `Hi ${order.customer.name},`,
    "",
    `Your invoice for Order ${order.order_no}:`,
    ...order.items.map((item) => `• ${item.description} - ₹${item.amount.toFixed(2)}`),
    "",
    `Total: ₹${order.total_amount.toFixed(2)}`,
    `Paid: ₹${order.amount_paid.toFixed(2)}`,
    `Due: ₹${due.toFixed(2)}`,
    "",
    "Pay via UPI or scan the QR code in the Darzi app.",
    "",
    `Thank you!`,
    order.business_name || "Darzi",
  ];

  const text = lines.join("\n");
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(text)}`;
}