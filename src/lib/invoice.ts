import { format } from "date-fns";
import { buildUPILink } from "@/lib/upi";
import { formatAddress } from "@/lib/customer";
import type { OrderWithDetails, Settings } from "@/types";
import referenceLogo from "../../resources/modern-tailors-invoice-logo.jpg?url";

// Everything the customer's bill shows, copied field by field from the order. Nothing internal
// (making cost, cost lines, profit, notes to self) is ever copied in, so it can't leak onto a PDF.
export interface InvoiceData {
  shop: { name: string; phone: string; address: string; logo: string };
  invoice_no: string;
  invoice_date: string;
  customer: { name: string; phone: string; address: string };
  order_no: string;
  received_date: string;
  received_time: string;
  items: Array<{
    name: string;
    // "Stitching Cost 2 x 650.0 = 1300.0" (Alteration Cost for alterations).
    work_label: string;
    qty: number;
    unit_price: number;
    charges: Array<{ label: string; amount: number }>;
    amount: number;
    delivery_date: string;
  }>;
  total: number;
  paid: number;
  paid_label: "Advance (if any)" | "Amount Paid";
  balance: number;
  terms: string[];
  // Only when something is still owed and the shop has a UPI ID.
  upi: { link: string; vpa: string; amount: number } | null;
}

type InvoiceSettings = Pick<Settings, "business_name" | "business_phone" | "business_address" | "upi_vpa" | "invoice_terms" | "shop_logo">;

const round2 = (n: number) => Math.round(n * 100) / 100;
const day = (ts: number) => format(new Date(ts), "dd-MM-yyyy");

export function getInvoiceLogo(customLogo?: string | null): string {
  return customLogo?.startsWith("data:image/") ? customLogo : referenceLogo;
}

export function buildInvoiceData(order: OrderWithDetails, settings: InvoiceSettings): InvoiceData {
  const shopName = settings.business_name?.trim() || order.business_name?.trim() || "Darzi";
  const balance = round2(Math.max(0, order.total_amount - order.amount_paid));
  const vpa = settings.upi_vpa?.trim() ?? "";
  const received = order.created_at || order.order_date;
  const [firstPayment] = order.payments;
  // The booking flow records its advance with the order's timestamp and this note.
  const bookingAdvance = order.payments.length === 1 &&
    firstPayment.note === "Advance" && firstPayment.paid_at === order.created_at;
  return {
    shop: {
      name: shopName,
      phone: settings.business_phone?.trim() ?? "",
      address: settings.business_address?.trim() ?? "",
      logo: getInvoiceLogo(settings.shop_logo),
    },
    invoice_no: order.order_no,
    invoice_date: day(order.order_date),
    customer: { name: order.customer.name, phone: order.customer.phone, address: formatAddress(order.customer) },
    order_no: order.order_no,
    received_date: day(received),
    received_time: format(new Date(received), "hh:mm a"),
    items: order.items.map((item) => ({
      name: item.description,
      work_label: item.work_type === "alteration" ? "Alteration Cost" : "Stitching Cost",
      qty: item.qty,
      unit_price: item.unit_price,
      charges: item.charges.map((c) => ({ label: c.label, amount: c.amount })),
      amount: item.amount,
      delivery_date: day(item.delivery_date ?? order.delivery_date),
    })),
    total: round2(order.total_amount),
    paid: round2(order.amount_paid),
    paid_label: order.payments.length === 0 || bookingAdvance ? "Advance (if any)" : "Amount Paid",
    balance,
    terms: (settings.invoice_terms ?? "").split("\n").map((t) => t.trim()).filter(Boolean),
    upi: balance > 0 && vpa ? { link: buildUPILink({ vpa, name: shopName, amount: balance, note: order.order_no }), vpa, amount: balance } : null,
  };
}

export function invoiceFileName(data: InvoiceData): string {
  const who = data.customer.name.replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `Invoice-${data.invoice_no}${who ? `-${who}` : ""}.pdf`;
}

// Match the reference's decimal amounts while keeping a second digit when needed for paise.
export function invoiceMoney(n: number): string {
  return n.toLocaleString("en-IN", { useGrouping: false, minimumFractionDigits: 1, maximumFractionDigits: 2 });
}
